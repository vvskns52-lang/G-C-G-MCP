import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { McpClientManager } from "../mcp/client-manager.js";
import { createDefaultProviders, type ModelId, type ModelProvider, type ProviderResult } from "../providers/index.js";

export interface CompareModelOutcome {
  model: ModelId;
  status: "fulfilled" | "rejected";
  result?: ProviderResult;
  error?: string;
}

export interface CompareOptions {
  models?: ModelId[];
  synthesizeBy?: ModelId | "none";
  cwd?: string;
  outputDir?: string;
  dryRun?: boolean;
  timeoutMs?: number;
  sharedContextServer?: string;
  onModelComplete?: (outcome: CompareModelOutcome) => void;
}

export interface CompareRunResult {
  runId: string;
  prompt: string;
  outcomes: CompareModelOutcome[];
  synthesis?: ProviderResult;
  totalDurationMs: number;
  reportPath?: string;
}

function buildCompareRunId(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${stamp}_compare`;
}

function buildCompareReport(result: CompareRunResult): string {
  const lines: string[] = [
    "# G-C-G Parallel Comparison Report",
    "",
    `- **Run ID**: \`${result.runId}\``,
    `- **Models**: ${result.outcomes.map((o) => `\`${o.model}\``).join(", ")}`,
    `- **Total Duration**: ${(result.totalDurationMs / 1000).toFixed(2)}s`,
    "",
    "## Prompt",
    "",
    result.prompt,
    "",
  ];

  for (const outcome of result.outcomes) {
    lines.push("---", "");
    if (outcome.status === "fulfilled" && outcome.result) {
      lines.push(
        `## ${outcome.result.providerName} (${(outcome.result.durationMs / 1000).toFixed(2)}s)`,
        "",
        outcome.result.output,
        ""
      );
    } else {
      lines.push(
        `## ${outcome.model.toUpperCase()} (FAILED)`,
        "",
        `> Error: ${outcome.error ?? "Unknown error"}`,
        ""
      );
    }
  }

  if (result.synthesis) {
    lines.push(
      "---",
      "",
      `## Final Synthesis (${result.synthesis.providerName})`,
      "",
      result.synthesis.output,
      ""
    );
  }

  return lines.join("\n");
}

export class ParallelCompareEngine {
  constructor(
    private readonly providers: Record<ModelId, ModelProvider> = createDefaultProviders(),
    private readonly mcpManager?: McpClientManager
  ) {}

  async run(prompt: string, options: CompareOptions = {}): Promise<CompareRunResult> {
    const start = Date.now();
    const runId = buildCompareRunId();
    const models: ModelId[] = options.models?.length ? options.models : ["gpt", "claude", "gemini"];

    const tasks = models.map(async (model): Promise<CompareModelOutcome> => {
      const provider = this.providers[model];
      if (!provider) {
        const outcome: CompareModelOutcome = {
          model,
          status: "rejected",
          error: `Unknown provider "${model}"`,
        };
        options.onModelComplete?.(outcome);
        return outcome;
      }

      try {
        const result = await provider.run(prompt, {
          cwd: options.cwd,
          timeoutMs: options.timeoutMs,
          dryRun: options.dryRun,
        });
        const outcome: CompareModelOutcome = { model, status: "fulfilled", result };
        options.onModelComplete?.(outcome);
        return outcome;
      } catch (err) {
        const outcome: CompareModelOutcome = {
          model,
          status: "rejected",
          error: err instanceof Error ? err.message : String(err),
        };
        options.onModelComplete?.(outcome);
        return outcome;
      }
    });

    const outcomes = await Promise.all(tasks);

    // Optionally persist each model's answer into the MCP Shared Context server
    if (this.mcpManager && options.sharedContextServer) {
      for (const outcome of outcomes) {
        if (outcome.status === "fulfilled" && outcome.result) {
          await this.mcpManager.callTool(options.sharedContextServer, "append_handoff", {
            key: runId,
            author: `${outcome.model}:compare`,
            content: outcome.result.output,
          });
        }
      }
    }

    // Optional synthesis step comparing all successful answers
    let synthesis: ProviderResult | undefined;
    const successful = outcomes.filter(
      (o): o is CompareModelOutcome & { result: ProviderResult } =>
        o.status === "fulfilled" && Boolean(o.result)
    );

    if (options.synthesizeBy && options.synthesizeBy !== "none" && successful.length >= 2) {
      const synthProvider = this.providers[options.synthesizeBy];
      if (synthProvider) {
        const comparisonInput = [
          "## 원래 질문",
          prompt,
          "",
          ...successful.flatMap((o) => [
            `## ${o.result.providerName} 답변`,
            o.result.output,
            "",
          ]),
          "위 모델들의 답변을 비교하여 (1) 공통 합의점, (2) 핵심 차이점 및 각 모델의 강점, (3) 최종 추천 결론을 간결하게 정리해 주세요.",
        ].join("\n");

        synthesis = await synthProvider.run(comparisonInput, {
          cwd: options.cwd,
          timeoutMs: options.timeoutMs,
          dryRun: options.dryRun,
          systemPrompt:
            "당신은 여러 AI 모델의 답변을 객관적으로 비교·통합하는 중재자입니다. 편향 없이 핵심 차이점과 최선의 통합안을 제시하세요.",
        });

        if (this.mcpManager && options.sharedContextServer) {
          await this.mcpManager.callTool(options.sharedContextServer, "append_handoff", {
            key: runId,
            author: `${options.synthesizeBy}:synthesis`,
            content: synthesis.output,
          });
        }
      }
    }

    const runResult: CompareRunResult = {
      runId,
      prompt,
      outcomes,
      synthesis,
      totalDurationMs: Date.now() - start,
    };

    if (options.outputDir) {
      const runDir = path.resolve(options.outputDir, runId);
      await mkdir(runDir, { recursive: true });

      for (const outcome of outcomes) {
        if (outcome.status === "fulfilled" && outcome.result) {
          await writeFile(
            path.join(runDir, `${outcome.model}.md`),
            outcome.result.output + "\n",
            "utf8"
          );
        }
      }
      if (synthesis) {
        await writeFile(path.join(runDir, "synthesis.md"), synthesis.output + "\n", "utf8");
      }

      const reportPath = path.join(runDir, "report.md");
      await writeFile(reportPath, buildCompareReport(runResult), "utf8");
      runResult.reportPath = reportPath;
    }

    return runResult;
  }
}
