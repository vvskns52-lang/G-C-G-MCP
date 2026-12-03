import { buildCombinedPrompt, checkBinaryVersion, runCliCommand } from "./cli-runner.js";
import type { ModelProvider, ProviderHealth, ProviderResult, ProviderRunOptions } from "./types.js";

export class GeminiCliProvider implements ModelProvider {
  readonly model = "gemini" as const;
  readonly name = "Gemini CLI (Gemini)";
  readonly binary = process.env.GCG_GEMINI_BIN || "gemini";
  readonly installHint = "npm install -g @google/gemini-cli && gemini";

  async run(prompt: string, options: ProviderRunOptions = {}): Promise<ProviderResult> {
    const fullPrompt = buildCombinedPrompt(prompt, options.systemPrompt);
    const extraArgs = process.env.GCG_GEMINI_ARGS
      ? process.env.GCG_GEMINI_ARGS.split(" ").filter(Boolean)
      : [];
    const args = [...extraArgs];
    const commandStr = `${this.binary}${extraArgs.length ? " " + extraArgs.join(" ") : ""} <stdin>`;

    if (options.dryRun) {
      const mockOutput = [
        "### [DRY-RUN] Gemini (Gemini CLI) 리뷰 및 종합 결과",
        "- 기획 대비 구현 정합성 검토 완료",
        "- 잠재적 엣지 케이스 및 성능 개선 포인트 도출",
        "- 최종 실행 권장 사항 요약 완료",
      ].join("\n");
      options.onChunk?.(mockOutput + "\n");
      return {
        model: this.model,
        providerName: this.name,
        output: mockOutput,
        stderr: "",
        durationMs: 14,
        command: commandStr,
        dryRun: true,
      };
    }

    const result = await runCliCommand({
      command: this.binary,
      args,
      stdin: fullPrompt,
      cwd: options.cwd,
      timeoutMs: options.timeoutMs,
      onStdout: options.onChunk,
    });

    if (result.exitCode !== 0) {
      throw new Error(
        `Gemini CLI failed (exit ${result.exitCode}): ${result.stderr || result.stdout}`
      );
    }

    return {
      model: this.model,
      providerName: this.name,
      output: result.stdout,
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
