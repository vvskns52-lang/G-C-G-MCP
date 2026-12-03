import { buildCombinedPrompt, checkBinaryVersion, runCliCommand } from "./cli-runner.js";
import type { ModelProvider, ProviderHealth, ProviderResult, ProviderRunOptions } from "./types.js";

interface AgyStreamEvent {
  event?: string;
  step_update?: {
    step_type?: string;
    text_delta?: string;
  };
  result?: {
    status?: string;
    response?: string;
    error?: string;
  };
}

/**
 * Parses NDJSON output from `agy --input-format stream-json --output-format stream-json`.
 */
export function parseAntigravityStreamOutput(stdout: string): {
  response: string;
  error?: string;
} {
  const lines = stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let finalResponse = "";
  let deltaFallback = "";

  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as AgyStreamEvent;
      if (parsed.event === "step_update" && parsed.step_update?.text_delta) {
        deltaFallback += parsed.step_update.text_delta;
      }
      if (parsed.event === "result" && parsed.result) {
        if (parsed.result.status && parsed.result.status !== "SUCCESS") {
          return {
            response: parsed.result.response ?? "",
            error: parsed.result.error || `Antigravity CLI exited with status ${parsed.result.status}`,
          };
        }
        finalResponse = parsed.result.response ?? "";
      }
    } catch {
      // Ignore non-JSON diagnostic lines
    }
  }

  return {
    response: (finalResponse || deltaFallback || stdout).trim(),
  };
}

export class AntigravityCliProvider implements ModelProvider {
  readonly model = "antigravity" as const;
  readonly name = "Antigravity CLI (agy)";
  readonly binary = process.env.GCG_AGY_BIN || "agy";
  readonly installHint = "https://antigravity.google/docs/install/ 설치 후 agy 실행하여 로그인";

  async run(prompt: string, options: ProviderRunOptions = {}): Promise<ProviderResult> {
    const fullPrompt = buildCombinedPrompt(prompt, options.systemPrompt);
    const extraArgs = process.env.GCG_AGY_ARGS
      ? process.env.GCG_AGY_ARGS.split(" ").filter(Boolean)
      : [];
    const args = ["--input-format", "stream-json", "--output-format", "stream-json", ...extraArgs];
    const commandStr = `${this.binary} ${args.join(" ")}`;

    if (options.dryRun) {
      const mockOutput = [
        "### [DRY-RUN] Antigravity CLI (agy) 결과",
        "- 요청 분석 및 멀티 에이전트 기반 결과물 생성 완료",
        "- 코드/구조 정합성 및 실행 가이드 검토 완료",
      ].join("\n");
      options.onChunk?.(mockOutput + "\n");
      return {
        model: this.model,
        providerName: this.name,
        output: mockOutput,
        stderr: "",
        durationMs: 13,
        command: commandStr,
        dryRun: true,
      };
    }

    const inputPayload =
      JSON.stringify({
        event: "user",
        message: { content: fullPrompt },
      }) + "\n";

    const result = await runCliCommand({
      command: this.binary,
      args,
      stdin: inputPayload,
      cwd: options.cwd,
      timeoutMs: options.timeoutMs,
    });

    const parsed = parseAntigravityStreamOutput(result.stdout);

    if (result.exitCode !== 0 || parsed.error) {
      throw new Error(
        `Antigravity CLI failed (exit ${result.exitCode}): ${parsed.error || result.stderr || result.stdout}`
      );
    }

    if (parsed.response) {
      options.onChunk?.(parsed.response + "\n");
    }

    return {
      model: this.model,
      providerName: this.name,
      output: parsed.response,
      stderr: result.stderr,
      durationMs: result.durationMs,
      command: commandStr,
      dryRun: false,
    };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const check = await checkBinaryVersion(this.binary);
    return {
      model: this.model,
      providerName: this.name,
      binary: this.binary,
      available: check.available,
      version: check.version,
      installHint: this.installHint,
    };
  }
}
