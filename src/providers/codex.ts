import { buildCombinedPrompt, checkBinaryVersion, runCliCommand } from "./cli-runner.js";
import type { ModelProvider, ProviderHealth, ProviderResult, ProviderRunOptions } from "./types.js";

export class CodexCliProvider implements ModelProvider {
  readonly model = "gpt" as const;
  readonly name = "OpenAI Codex CLI (GPT)";
  readonly binary = process.env.GCG_CODEX_BIN || "codex";
  readonly installHint = "npm install -g @openai/codex && codex login";

  async run(prompt: string, options: ProviderRunOptions = {}): Promise<ProviderResult> {
    const fullPrompt = buildCombinedPrompt(prompt, options.systemPrompt);
    const extraArgs = process.env.GCG_CODEX_ARGS
      ? process.env.GCG_CODEX_ARGS.split(" ").filter(Boolean)
      : [];
    const args = ["exec", "--skip-git-repo-check", ...extraArgs, "-"];
    const commandStr = `${this.binary} ${args.join(" ")}`;

    if (options.dryRun) {
      const mockOutput = [
        "### [DRY-RUN] GPT (Codex CLI) 기획 결과",
        "- 목표 분석 및 요구사항 정리 완료",
        "- 핵심 아키텍처 및 모듈 분리 계획 수립",
        "- 다음 단계(구현)를 위한 작업 체크리스트 작성",
      ].join("\n");
      options.onChunk?.(mockOutput + "\n");
      return {
        model: this.model,
        providerName: this.name,
        output: mockOutput,
        stderr: "",
        durationMs: 12,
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
        `Codex CLI failed (exit ${result.exitCode}): ${result.stderr || result.stdout}`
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
