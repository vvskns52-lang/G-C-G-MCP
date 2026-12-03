import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { McpClientManager } from "../src/mcp/client-manager.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("MCP Shared Context Server + ClientManager", () => {
  it("connects over stdio, lists tools, and persists handoffs across calls", async () => {
    const contextDir = await mkdtemp(path.join(os.tmpdir(), "gcg-mcp-ctx-"));
    tempDirs.push(contextDir);

    const manager = new McpClientManager();
    const serverScript = path.resolve("dist/mcp/shared-context-server.js");

    try {
      await manager.connect("gcg-shared-context", {
        command: process.execPath,
        args: [serverScript],
        env: { GCG_CONTEXT_DIR: contextDir },
      });

      const tools = await manager.listTools("gcg-shared-context");
      const toolNames = tools.map((t) => t.name);
      expect(toolNames).toContain("save_context");
      expect(toolNames).toContain("append_handoff");
      expect(toolNames).toContain("get_context");
      expect(toolNames).toContain("list_contexts");

      await manager.callTool("gcg-shared-context", "save_context", {
        key: "demo-run",
        author: "gpt:plan",
        content: "1단계 기획 완료",
      });

      await manager.callTool("gcg-shared-context", "append_handoff", {
        key: "demo-run",
        author: "claude:build",
        content: "2단계 구현 완료",
      });

      const fetched = await manager.callTool("gcg-shared-context", "get_context", {
        key: "demo-run",
      });

      expect(fetched).toContain("1단계 기획 완료");
      expect(fetched).toContain("2단계 구현 완료");
      expect(fetched).toContain("[claude:build]");
    } finally {
      await manager.closeAll();
    }
  });
});
