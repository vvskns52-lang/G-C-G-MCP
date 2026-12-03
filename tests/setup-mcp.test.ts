import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setupCliMcpConfigs, upsertCodexTomlMcp } from "../src/mcp/setup-cli-mcp.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("upsertCodexTomlMcp", () => {
  it("preserves unrelated TOML sections and replaces existing server section idempotently", () => {
    const initial = [
      'model = "o3"',
      "",
      "[mcp_servers.other-server]",
      'command = "python3"',
      'args = ["other.py"]',
      "",
      "[mcp_servers.gcg-shared-context]",
      'command = "node"',
      'args = ["old.js"]',
      "",
      "[mcp_servers.gcg-shared-context.env]",
      'GCG_CONTEXT_DIR = "/old"',
      "",
    ].join("\n");

    const updated = upsertCodexTomlMcp(initial, "gcg-shared-context", {
      command: "node",
      args: ["/new/dist/mcp/shared-context-server.js"],
      env: { GCG_CONTEXT_DIR: "/new/.gcg-context" },
    });

    expect(updated).toContain('model = "o3"');
    expect(updated).toContain("[mcp_servers.other-server]");
    expect(updated).not.toContain("old.js");
    expect(updated).toContain('args = ["/new/dist/mcp/shared-context-server.js"]');
    expect(updated).toContain('GCG_CONTEXT_DIR = "/new/.gcg-context"');
  });
});

describe("setupCliMcpConfigs", () => {
  it("creates/updates Claude, Gemini, Codex, and local mcp.config.json cleanly", async () => {
    const homeDir = await mkdtemp(path.join(os.tmpdir(), "gcg-home-"));
    const projectDir = await mkdtemp(path.join(os.tmpdir(), "gcg-proj-"));
    tempDirs.push(homeDir, projectDir);

    // Pre-populate ~/.claude.json with an existing key to verify preservation
    await writeFile(
      path.join(homeDir, ".claude.json"),
      JSON.stringify({ theme: "dark", mcpServers: { existing: { command: "echo" } } }, null, 2),
      "utf8"
    );

    const results = await setupCliMcpConfigs({
      homeDir,
      projectDir,
    });

    expect(results.map((r) => r.target)).toEqual([
      "claude",
      "gemini",
      "codex",
      "antigravity",
      "local",
    ]);
    expect(results[0].action).toBe("updated");
    expect(results[1].action).toBe("created");
    expect(results[2].action).toBe("created");
    expect(results[3].action).toBe("created");
    expect(results[4].action).toBe("created");

    const agyJson = JSON.parse(
      await readFile(path.join(homeDir, ".gemini", "config", "mcp_config.json"), "utf8")
    );
    expect(agyJson.mcpServers["gcg-shared-context"].command).toBe("node");

    const claudeJson = JSON.parse(await readFile(path.join(homeDir, ".claude.json"), "utf8"));
    expect(claudeJson.theme).toBe("dark");
    expect(claudeJson.mcpServers.existing.command).toBe("echo");
    expect(claudeJson.mcpServers["gcg-shared-context"].command).toBe("node");

    const geminiJson = JSON.parse(
      await readFile(path.join(homeDir, ".gemini", "settings.json"), "utf8")
    );
    expect(geminiJson.mcpServers["gcg-shared-context"].args[0]).toContain(
      "shared-context-server.js"
    );

    const codexToml = await readFile(path.join(homeDir, ".codex", "config.toml"), "utf8");
    expect(codexToml).toContain("[mcp_servers.gcg-shared-context]");

    const localJson = JSON.parse(await readFile(path.join(projectDir, "mcp.config.json"), "utf8"));
    expect(localJson.servers["gcg-shared-context"].command).toBe("node");
  });

  it("does not write files when dryRun is true", async () => {
    const homeDir = await mkdtemp(path.join(os.tmpdir(), "gcg-dry-home-"));
    const projectDir = await mkdtemp(path.join(os.tmpdir(), "gcg-dry-proj-"));
    tempDirs.push(homeDir, projectDir);

    const results = await setupCliMcpConfigs({
      homeDir,
      projectDir,
      dryRun: true,
    });

    expect(results.every((r) => r.action === "dry-run")).toBe(true);
    await expect(readFile(path.join(homeDir, ".claude.json"), "utf8")).rejects.toThrow();
  });
});
