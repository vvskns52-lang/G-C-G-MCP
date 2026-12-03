/**
 * G-C-G-MCP 활용 예제 스크립트
 *
 * 내장 Shared Context MCP 서버에 직접 연결하여:
 * 1) 등록된 MCP 도구 목록을 조회하고
 * 2) GPT → Claude → Gemini 간 작업 컨텍스트를 저장/이어쓰기(handoff)한 뒤
 * 3) 통합된 컨텍스트를 다시 읽어오는 전체 흐름을 보여줍니다.
 *
 * 실행 방법:
 *   npm run build
 *   npm run example:mcp
 */
import path from "node:path";
import { McpClientManager } from "../src/mcp/client-manager.js";

async function main() {
  const manager = new McpClientManager();
  const serverScript = path.resolve("dist/mcp/shared-context-server.js");

  console.log("🔌 G-C-G Shared Context MCP 서버에 연결 중...");
  await manager.connect("gcg-shared-context", {
    command: process.execPath,
    args: [serverScript],
    env: {
      GCG_CONTEXT_DIR: path.resolve(".gcg-context"),
    },
  });

  try {
    const tools = await manager.listTools("gcg-shared-context");
    console.log("\n🧰 사용 가능한 MCP 도구 목록:");
    for (const tool of tools) {
      console.log(`  - ${tool.name}: ${tool.description ?? ""}`);
    }

    const contextKey = "sample-project-handoff";

    console.log(`\n📝 [1단계] GPT 기획안을 MCP 컨텍스트("${contextKey}")에 저장...`);
    await manager.callTool("gcg-shared-context", "save_context", {
      key: contextKey,
      author: "gpt:architect",
      content: "목표: 실시간 환율 알림 봇 제작\n핵심 모듈: fetcher, alert-rule, notifier",
    });

    console.log("📝 [2단계] Claude 구현 노트를 MCP 컨텍스트에 이어쓰기(append_handoff)...");
    await manager.callTool("gcg-shared-context", "append_handoff", {
      key: contextKey,
      author: "claude:coder",
      content: "TypeScript fetch 기반 환율 조회기 및 텔레그램 웹훅 전송 함수 초안 작성 완료.",
    });

    console.log("📝 [3단계] Gemini 리뷰 의견을 MCP 컨텍스트에 이어쓰기...");
    await manager.callTool("gcg-shared-context", "append_handoff", {
      key: contextKey,
      author: "gemini:reviewer",
      content: "API 호출 실패 시 지수 백오프 재시도 로직 및 중복 알림 방지 쿨다운 추가 권장.",
    });

    console.log("\n📖 [조회] 저장된 전체 공유 컨텍스트:\n");
    const fullContext = await manager.callTool("gcg-shared-context", "get_context", {
      key: contextKey,
    });
    console.log(fullContext);

    console.log("\n📂 현재 저장된 모든 컨텍스트 키:");
    const list = await manager.callTool("gcg-shared-context", "list_contexts");
    console.log(list);
  } finally {
    await manager.closeAll();
    console.log("\n✅ MCP 연결 종료 완료.");
  }
}

main().catch((err) => {
  console.error("❌ 예제 실행 실패:", err);
  process.exit(1);
});
