#!/usr/bin/env node
import { access } from "node:fs/promises";
import path from "node:path";
import { Command } from "commander";
import { McpClientManager } from "./mcp/client-manager.js";
import { setupCliMcpConfigs, type SetupTarget } from "./mcp/setup-cli-mcp.js";
import { startSharedContextServer } from "./mcp/shared-context-server.js";
import { PipelineEngine } from "./pipeline/engine.js";
import { getPreset, listPresets } from "./pipeline/presets.js";
import { checkAllProviders } from "./providers/index.js";

const program = new Command();

program
  .name("gcg")
  .description("Gemini + Claude + GPT multi-model orchestrator (Subscription CLIs + MCP)")
  .version("0.1.0");

program
  .command("doctor")
  .description("구독 CLI(codex, claude, gemini) 설치 및 사용 가능 여부를 점검합니다.")
  .action(async () => {
    console.log("🔍 G-C-G-MCP CLI 환경 점검 중...\n");
    const checks = await checkAllProviders();

    for (const item of checks) {
      const status = item.available ? "✅ READY" : "❌ MISSING";
      const versionInfo = item.version ? ` (${item.version})` : "";
      console.log(`${status}  [${item.model.toUpperCase()}] ${item.providerName}${versionInfo}`);
      if (!item.available) {
        console.log(`          └─ 설치/로그인: ${item.installHint}`);
      }
    }
    console.log("");
  });

program
  .command("presets")
  .description("사용 가능한 역할 분담 파이프라인 프리셋 목록을 출력합니다.")
  .action(() => {
    console.log("📋 사용 가능한 파이프라인 프리셋:\n");
    for (const preset of listPresets()) {
      console.log(`• ${preset.id} — ${preset.name}`);
      console.log(`  ${preset.description}`);
      const chain = preset.steps.map((s) => `${s.model.toUpperCase()}(${s.title})`).join(" → ");
      console.log(`  흐름: ${chain}\n`);
    }
  });

program
  .command("run")
  .description("역할 분담 파이프라인을 실행합니다.")
  .argument("<task>", "수행할 작업 내용")
  .option("-p, --preset <id>", "파이프라인 프리셋 ID", "plan-build-review")
  .option("-o, --output-dir <dir>", "결과 리포트 저장 경로", ".gcg-runs")
  .option("--dry-run", "실제 CLI 호출 없이 파이프라인 흐름을 시뮬레이션합니다.", false)
  .option("--mcp-config <file>", "연결할 MCP 설정 파일 경로", "mcp.config.json")
  .option("--timeout <sec>", "단계별 타임아웃(초)", "300")
  .action(async (task: string, opts) => {
    const preset = getPreset(opts.preset);
    if (!preset) {
      console.error(`❌ 알 수 없는 프리셋입니다: "${opts.preset}"`);
      console.error(`   "npm run dev -- presets" 로 사용 가능한 프리셋을 확인하세요.`);
      process.exit(1);
    }

    const mcpManager = new McpClientManager();
    let sharedContextServer: string | undefined;

    try {
      const configPath = path.resolve(opts.mcpConfig);
      await access(configPath);
      const connected = await mcpManager.loadFromConfigFile(configPath);
      if (connected.length > 0) {
        console.log(`🔌 연결된 MCP 서버: ${connected.join(", ")}`);
        if (connected.includes("gcg-shared-context")) {
          sharedContextServer = "gcg-shared-context";
        }
      }
    } catch {
      // mcp.config.json is optional; proceed without external MCP servers
    }

    const engine = new PipelineEngine(undefined, mcpManager);

    console.log(`\n🚀 파이프라인 시작: ${preset.name}`);
    console.log(`📝 작업: ${task}`);
    if (opts.dryRun) {
      console.log("🧪 DRY-RUN 모드 (실제 모델 CLI를 호출하지 않습니다)");
    }
    console.log("");

    try {
      const result = await engine.run(preset, task, {
        outputDir: opts.outputDir,
        dryRun: Boolean(opts.dryRun),
        timeoutMs: Number(opts.timeout) * 1000,
        sharedContextServer,
        onStepStart: (step, idx, total) => {
          console.log(
            `\n━━━ [${idx + 1}/${total}] ${step.title} (${step.model.toUpperCase()}) ━━━\n`
          );
        },
        onStepChunk: (_step, chunk) => {
          process.stdout.write(chunk);
        },
        onStepComplete: (stepRes) => {
          console.log(
            `\n✅ 완료 (${(stepRes.result.durationMs / 1000).toFixed(2)}s)`
          );
        },
      });

      console.log("\n========================================");
      console.log(`🎉 전체 파이프라인 완료! (${(result.totalDurationMs / 1000).toFixed(2)}s)`);
      if (result.reportPath) {
        console.log(`📄 리포트 저장됨: ${result.reportPath}`);
      }
      console.log("========================================\n");
    } finally {
      await mcpManager.closeAll();
    }
  });

program
  .command("setup-mcp")
  .description(
    "Claude, Gemini, Codex CLI 및 로컬 mcp.config.json에 내장 공유 컨텍스트 MCP 서버를 자동 등록합니다."
  )
  .option(
    "-t, --targets <list>",
    "등록 대상 (쉼표 구분: claude,gemini,codex,local)",
    "claude,gemini,codex,local"
  )
  .option("-n, --server-name <name>", "등록할 MCP 서버 이름", "gcg-shared-context")
  .option("--context-dir <dir>", "공유 컨텍스트 저장 디렉터리")
  .option("--dry-run", "실제 파일을 수정하지 않고 변경 대상만 미리 확인합니다.", false)
  .action(async (opts) => {
    const validTargets = new Set<SetupTarget>(["claude", "gemini", "codex", "local"]);
    const parsedTargets = String(opts.targets)
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean) as SetupTarget[];

    for (const t of parsedTargets) {
      if (!validTargets.has(t)) {
        console.error(`❌ 알 수 없는 대상입니다: "${t}" (가능: claude, gemini, codex, local)`);
        process.exit(1);
      }
    }

    const results = await setupCliMcpConfigs({
      serverName: opts.serverName,
      contextDir: opts.contextDir,
      targets: parsedTargets,
      dryRun: Boolean(opts.dryRun),
    });

    console.log(
      opts.dryRun
        ? "🧪 [DRY-RUN] 아래 설정 파일에 MCP 서버가 등록될 예정입니다:\n"
        : "✅ MCP 서버 자동 등록 완료:\n"
    );

    for (const r of results) {
      const badge =
        r.action === "dry-run"
          ? "PREVIEW"
          : r.action === "created"
            ? "CREATED"
            : "UPDATED";
      console.log(`  [${badge}] ${r.target.padEnd(7)} → ${r.filePath}`);
    }
    console.log("\n💡 참고: 최초 실행 전 'npm run build'로 dist/를 빌드해 두세요.\n");
  });

program
  .command("mcp-server")
  .description("공유 컨텍스트 MCP 서버를 stdio 모드로 실행합니다.")
  .action(async () => {
    await startSharedContextServer();
  });

program.parseAsync(process.argv).catch((err) => {
  console.error("❌ 실행 오류:", err instanceof Error ? err.message : err);
  process.exit(1);
});
