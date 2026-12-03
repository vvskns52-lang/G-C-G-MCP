import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export type SetupTarget = "claude" | "gemini" | "codex" | "antigravity" | "local";

export interface SetupMcpOptions {
  /** Home directory override (useful for testing) */
  homeDir?: string;
  /** Project root directory */
  projectDir?: string;
  /** Registered MCP server name (default: gcg-shared-context) */
  serverName?: string;
  /** Shared context storage directory */
  contextDir?: string;
  /** Targets to configure (default: all) */
  targets?: SetupTarget[];
  /** Preview changes without writing files */
  dryRun?: boolean;
}

export interface SetupTargetResult {
  target: SetupTarget;
  filePath: string;
  action: "updated" | "created" | "dry-run";
}

function escapeTomlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function readFileIfExists(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

async function upsertJsonMcpConfig(
  filePath: string,
  rootKey: "mcpServers" | "servers",
  serverName: string,
  entry: { command: string; args: string[]; env: Record<string, string> },
  dryRun: boolean
): Promise<"updated" | "created" | "dry-run"> {
  const existingRaw = await readFileIfExists(filePath);
  let data: Record<string, unknown> = {};

  if (existingRaw !== null && existingRaw.trim().length > 0) {
    data = JSON.parse(existingRaw) as Record<string, unknown>;
  }

  const existingMap =
    typeof data[rootKey] === "object" && data[rootKey] !== null
      ? (data[rootKey] as Record<string, unknown>)
      : {};

  data[rootKey] = {
    ...existingMap,
    [serverName]: entry,
  };

  if (dryRun) {
    return "dry-run";
  }

  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
  return existingRaw === null ? "created" : "updated";
}

/**
 * Inserts or replaces [mcp_servers.<serverName>] and [mcp_servers.<serverName>.env]
 * sections inside Codex CLI's config.toml without clobbering other settings.
 */
export function upsertCodexTomlMcp(
  existingContent: string,
  serverName: string,
  entry: { command: string; args: string[]; env: Record<string, string> }
): string {
  const escapedName = escapeRegExp(serverName);

  // Strip any existing [mcp_servers.<name>] or [mcp_servers.<name>.env] sections
  const sectionPattern = new RegExp(
    `(?:^|\\n)\\[mcp_servers\\.${escapedName}(?:\\.env)?\\][\\s\\S]*?(?=\\n\\[|$)`,
    "g"
  );
  const cleaned = existingContent.replace(sectionPattern, "").trimEnd();

  const argsToml = entry.args.map((a) => `"${escapeTomlString(a)}"`).join(", ");
  const envLines = Object.entries(entry.env).map(
    ([k, v]) => `${k} = "${escapeTomlString(v)}"`
  );

  const newBlock = [
    `[mcp_servers.${serverName}]`,
    `command = "${escapeTomlString(entry.command)}"`,
    `args = [${argsToml}]`,
    ...(envLines.length > 0
      ? ["", `[mcp_servers.${serverName}.env]`, ...envLines]
      : []),
  ].join("\n");

  if (!cleaned) {
    return newBlock + "\n";
  }
  return `${cleaned}\n\n${newBlock}\n`;
}

export async function setupCliMcpConfigs(
  options: SetupMcpOptions = {}
): Promise<SetupTargetResult[]> {
  const homeDir = options.homeDir ?? os.homedir();
  const projectDir = path.resolve(options.projectDir ?? process.cwd());
  const serverName = options.serverName ?? "gcg-shared-context";
  const contextDir = path.resolve(
    options.contextDir ?? path.join(projectDir, ".gcg-context")
  );
  const targets: SetupTarget[] = options.targets ?? [
    "claude",
    "gemini",
    "codex",
    "antigravity",
    "local",
  ];
  const dryRun = Boolean(options.dryRun);

  const serverScriptPath = path.join(
    projectDir,
    "dist",
    "mcp",
    "shared-context-server.js"
  );

  const entry = {
    command: "node",
    args: [serverScriptPath],
    env: {
      GCG_CONTEXT_DIR: contextDir,
    },
  };

  const results: SetupTargetResult[] = [];

  for (const target of targets) {
    if (target === "claude") {
      const filePath = path.join(homeDir, ".claude.json");
      const action = await upsertJsonMcpConfig(
        filePath,
        "mcpServers",
        serverName,
        entry,
        dryRun
      );
      results.push({ target, filePath, action });
    } else if (target === "gemini") {
      const filePath = path.join(homeDir, ".gemini", "settings.json");
      const action = await upsertJsonMcpConfig(
        filePath,
        "mcpServers",
        serverName,
        entry,
        dryRun
      );
      results.push({ target, filePath, action });
    } else if (target === "antigravity") {
      const filePath = path.join(homeDir, ".gemini", "config", "mcp_config.json");
      const action = await upsertJsonMcpConfig(
        filePath,
        "mcpServers",
        serverName,
        entry,
        dryRun
      );
      results.push({ target, filePath, action });
    } else if (target === "codex") {
      const filePath = path.join(homeDir, ".codex", "config.toml");
      const existingRaw = await readFileIfExists(filePath);
      const updated = upsertCodexTomlMcp(existingRaw ?? "", serverName, entry);

      if (dryRun) {
        results.push({ target, filePath, action: "dry-run" });
      } else {
        await mkdir(path.dirname(filePath), { recursive: true });
        await writeFile(filePath, updated, "utf8");
        results.push({
          target,
          filePath,
          action: existingRaw === null ? "created" : "updated",
        });
      }
    } else if (target === "local") {
      const filePath = path.join(projectDir, "mcp.config.json");
      const action = await upsertJsonMcpConfig(
        filePath,
        "servers",
        serverName,
        entry,
        dryRun
      );
      results.push({ target, filePath, action });
    }
  }

  return results;
}

/**
 * Syncs an arbitrary map of MCP server configs (e.g. from mcp.config.json)
 * to Claude, Gemini, Antigravity, and Codex CLI config files.
 */
export async function syncServersToCliConfigs(
  servers: Record<string, { command: string; args?: string[]; env?: Record<string, string> }>,
  options: { homeDir?: string; targets?: Array<Exclude<SetupTarget, "local">> } = {}
): Promise<SetupTargetResult[]> {
  const homeDir = options.homeDir ?? os.homedir();
  const targets = options.targets ?? ["claude", "gemini", "codex", "antigravity"];
  const results: SetupTargetResult[] = [];

  for (const [serverName, cfg] of Object.entries(servers)) {
    const entry = {
      command: cfg.command,
      args: cfg.args ?? [],
      env: cfg.env ?? {},
    };

    for (const target of targets) {
      if (target === "claude") {
        const filePath = path.join(homeDir, ".claude.json");
        const action = await upsertJsonMcpConfig(filePath, "mcpServers", serverName, entry, false);
        results.push({ target, filePath, action });
      } else if (target === "gemini") {
        const filePath = path.join(homeDir, ".gemini", "settings.json");
        const action = await upsertJsonMcpConfig(filePath, "mcpServers", serverName, entry, false);
        results.push({ target, filePath, action });
      } else if (target === "antigravity") {
        const filePath = path.join(homeDir, ".gemini", "config", "mcp_config.json");
        const action = await upsertJsonMcpConfig(filePath, "mcpServers", serverName, entry, false);
        results.push({ target, filePath, action });
      } else if (target === "codex") {
        const filePath = path.join(homeDir, ".codex", "config.toml");
        const existingRaw = await readFileIfExists(filePath);
        const updated = upsertCodexTomlMcp(existingRaw ?? "", serverName, entry);
        await mkdir(path.dirname(filePath), { recursive: true });
        await writeFile(filePath, updated, "utf8");
        results.push({
          target,
          filePath,
          action: existingRaw === null ? "created" : "updated",
        });
      }
    }
  }

  return results;
}
