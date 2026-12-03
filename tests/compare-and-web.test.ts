import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ParallelCompareEngine } from "../src/pipeline/compare.js";
import { startWebDashboard } from "../src/web/server.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("ParallelCompareEngine (dry-run)", () => {
  it("runs all 3 models concurrently, synthesizes, and writes report.md", async () => {
    const outDir = await mkdtemp(path.join(os.tmpdir(), "gcg-cmp-"));
    tempDirs.push(outDir);

    const engine = new ParallelCompareEngine();
    const result = await engine.run("Node.js vs Deno 비교", {
      models: ["gpt", "claude", "gemini"],
      synthesizeBy: "gemini",
      outputDir: outDir,
      dryRun: true,
    });

    expect(result.outcomes).toHaveLength(3);
    expect(result.outcomes.every((o) => o.status === "fulfilled")).toBe(true);
    expect(result.synthesis).toBeTruthy();
    expect(result.reportPath).toBeTruthy();

    const report = await readFile(result.reportPath!, "utf8");
    expect(report).toContain("# G-C-G Parallel Comparison Report");
    expect(report).toContain("Final Synthesis");
  });
});

describe("Web Dashboard HTTP server", () => {
  it("serves dashboard HTML and handles compare & MCP context APIs", async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "gcg-web-"));
    tempDirs.push(tmpRoot);

    const { url, server } = await startWebDashboard({
      port: 0,
      host: "127.0.0.1",
      runsDir: path.join(tmpRoot, "runs"),
      contextDir: path.join(tmpRoot, "ctx"),
    });

    try {
      const htmlRes = await fetch(url + "/");
      expect(htmlRes.status).toBe(200);
      const html = await htmlRes.text();
      expect(html).toContain("G-C-G-MCP Studio");

      const cmpRes = await fetch(url + "/api/compare/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: "테스트 비교",
          models: ["gpt", "claude", "gemini"],
          synthesizeBy: "gemini",
          dryRun: true,
        }),
      });
      expect(cmpRes.status).toBe(200);
      const cmpData = (await cmpRes.json()) as { outcomes: unknown[]; synthesis?: unknown };
      expect(cmpData.outcomes).toHaveLength(3);
      expect(cmpData.synthesis).toBeTruthy();

      const saveRes = await fetch(url + "/api/mcp/contexts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "web-test",
          author: "user:test",
          content: "hello mcp",
          mode: "save",
        }),
      });
      expect(saveRes.status).toBe(200);

      const getRes = await fetch(url + "/api/mcp/contexts/web-test");
      expect(getRes.status).toBe(200);
      const ctxData = (await getRes.json()) as { content: string };
      expect(ctxData.content).toBe("hello mcp");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
