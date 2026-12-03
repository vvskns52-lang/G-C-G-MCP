import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { McpClientManager } from "../mcp/client-manager.js";
import { createDefaultProviders, type ModelId, type ModelProvider } from "../providers/index.js";
import type {
  PipelineDefinition,
  PipelineRunOptions,
  PipelineRunResult,
  StepExecutionResult,
} from "./types.js";

/**
 * Replaces {{input}}, {{previous}}, and {{steps.<id>.output}} placeholders.
 */
export function renderPromptTemplate(
  template: string,
  context: {
    input: string;
    previous: string;
    steps: Record<string, string>;
  }
): string {
  return template
    .replaceAll("{{input}}", context.input)
    .replaceAll("{{previous}}", context.previous)
    .replace(/\{\{steps\.([a-zA-Z0-9_-]+)\.output\}\}/g, (_match, stepId: string) => {
      return context.steps[stepId] ?? `(step "${stepId}" output not available)`;
    });
}

function buildRunId(pipelineId: string): string {
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${stamp}_${pipelineId}`;
}

function buildMarkdownReport(result: PipelineRunResult): string {
  const lines: string[] = [
    `# G-C-G Pipeline Report: ${result.pipeline.name}`,
    "",
    `- **Run ID**: \`${result.runId}\``,
    `- **Pipeline**: \`${result.pipeline.id}\``,
    `- **Total Duration**: ${(result.totalDurationMs / 1000).toFixed(2)}s`,
    "",
    "## Original Task",
    "",
    result.input,
    "",
  ];

  for (const [idx, stepRes] of result.steps.entries()) {
    lines.push(
      "---",
      "",
      `## Step ${idx + 1}: ${stepRes.step.title} (${stepRes.result.providerName})`,
      "",
      `- **Step ID**: \`${stepRes.step.id}\``,
      `- **Model**: \`${stepRes.step.model}\``,
      `- **Duration**: ${(stepRes.result.durationMs / 1000).toFixed(2)}s`,
      stepRes.result.dryRun ? `- **Mode**: DRY-RUN` : `- **Command**: \`${stepRes.result.command}\``,
      "",
      stepRes.result.output,
      ""
    );
  }

  return lines.join("\n");
}

export class PipelineEngine {
  constructor(
    private readonly providers: Record<ModelId, ModelProvider> = createDefaultProviders(),
    private readonly mcpManager?: McpClientManager
  ) {}

  async run(
    pipeline: PipelineDefinition,
    input: string,
    options: PipelineRunOptions = {}
  ): Promise<PipelineRunResult> {
    const start = Date.now();
    const runId = buildRunId(pipeline.id);
    const stepOutputs: Record<string, string> = {};
    const stepResults: StepExecutionResult[] = [];
    let previousOutput = "";

    const total = pipeline.steps.length;

    for (let i = 0; i < total; i++) {
      const step = pipeline.steps[i];
      const provider = this.providers[step.model];
      if (!provider) {
        throw new Error(`Unknown model provider "${step.model}" in step "${step.id}".`);
      }

      options.onStepStart?.(step, i, total);

      const renderedPrompt = renderPromptTemplate(step.promptTemplate, {
        input,
        previous: previousOutput,
        steps: stepOutputs,
      });

      const result = await provider.run(renderedPrompt, {
        cwd: options.cwd,
        systemPrompt: step.systemPrompt,
        timeoutMs: options.timeoutMs,
        dryRun: options.dryRun,
        onChunk: (chunk) => options.onStepChunk?.(step, chunk),
      });

      stepOutputs[step.id] = result.output;
      previousOutput = result.output;

      const stepResult: StepExecutionResult = {
        step,
        renderedPrompt,
        result,
      };
      stepResults.push(stepResult);

      // Persist stage handoff to MCP Shared Context server if connected
      if (this.mcpManager && options.sharedContextServer) {
        await this.mcpManager.callTool(options.sharedContextServer, "append_handoff", {
          key: runId,
          author: `${step.model}:${step.id}`,
          content: result.output,
        });
      }

      options.onStepComplete?.(stepResult, i, total);
    }

    const runResult: PipelineRunResult = {
      runId,
      pipeline,
      input,
      steps: stepResults,
      totalDurationMs: Date.now() - start,
    };

    if (options.outputDir) {
      const runDir = path.resolve(options.outputDir, runId);
      await mkdir(runDir, { recursive: true });

      for (const [idx, stepRes] of stepResults.entries()) {
        const stepFile = path.join(
          runDir,
          `${String(idx + 1).padStart(2, "0")}_${stepRes.step.id}_${stepRes.step.model}.md`
        );
        await writeFile(stepFile, stepRes.result.output + "\n", "utf8");
      }

      const reportPath = path.join(runDir, "report.md");
      await writeFile(reportPath, buildMarkdownReport(runResult), "utf8");
      runResult.reportPath = reportPath;
    }

    return runResult;
  }
}
