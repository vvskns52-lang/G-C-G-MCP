import { buildCombinedPrompt, checkBinaryVersion, runCliCommand } from "./cli-runner.js";
import type { ModelProvider, ProviderHealth, ProviderResult, ProviderRunOptions } from "./types.js";

export class ClaudeCliProvider implements ModelProvider {
  readonly model = "claude" as const;
  readonly name = "Claude Code CLI (Claude)";
  readonly binary = process.env.GCG_CLAUDE_BIN || "claude";
  readonly installHint = "npm install -g @anthropic-ai/claude-code && claude login";

  async run(prompt: string, options: ProviderRunOptions = {}): Promise<ProviderResult> {
    const fullPrompt = buildCombinedPrompt(prompt, options.systemPrompt);
    const extraArgs = process.env.GCG_CLAUDE_ARGS
      ? process.env.GCG_CLAUDE_ARGS.split(" ").filter(Boolean)
      : [];
    const args = ["-p", "--output-format", "text", "--permission-mode", "dontAsk", ...extraArgs];
    const commandStr = `${this.binary} ${args.join(" ")}`;

    if (options.dryRun) {
      const mockOutput = [
        "### [DRY-RUN] Claude (Claude Code CLI) 구현 결과",
        "- 기획안을 바탕으로 핵심 모듈 및 코드 초안 작성 완료",
        "- 타입 안정성 및 에러 처리 반영",
        "- 리뷰 단계에서 확인할 테스트 포인트 정리",
      ].join("\n");
      options.onChunk?.(mockOutput + "\n");
      return {
        model: this.model,
        providerName: this.name,
        output: mockOutput,
        stderr: "",
        durationMs: 15,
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
        `Claude CLI failed (exit ${result.exitCode}): ${result.stderr || result.stdout}`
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
