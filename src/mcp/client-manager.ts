import { readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

export interface McpServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export interface McpConfigFile {
  servers: Record<string, McpServerConfig>;
}

export interface ConnectedMcpServer {
  name: string;
  client: Client;
  transport: StdioClientTransport;
}

/**
 * Manages MCP client connections from the orchestrator to local/shared MCP servers.
 */
export class McpClientManager {
  private readonly connections = new Map<string, ConnectedMcpServer>();

  async loadFromConfigFile(configPath: string): Promise<string[]> {
    const resolved = path.resolve(configPath);
    const raw = await readFile(resolved, "utf8");
    const parsed = JSON.parse(raw) as McpConfigFile;
    const connectedNames: string[] = [];

    for (const [name, serverConfig] of Object.entries(parsed.servers ?? {})) {
      await this.connect(name, serverConfig);
      connectedNames.push(name);
    }

    return connectedNames;
  }

  async connect(name: string, config: McpServerConfig): Promise<void> {
    if (this.connections.has(name)) {
      return;
    }

    const mergedEnv: Record<string, string> = {};
    for (const [k, v] of Object.entries(process.env)) {
      if (v !== undefined) {
        mergedEnv[k] = v;
      }
    }
    if (config.env) {
      Object.assign(mergedEnv, config.env);
    }

    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args ?? [],
      env: mergedEnv,
    });

    const client = new Client(
      {
        name: "gcg-orchestrator",
        version: "0.1.0",
      },
      {
        capabilities: {},
      }
    );

    await client.connect(transport);
    this.connections.set(name, { name, client, transport });
  }

  async listTools(serverName: string): Promise<Array<{ name: string; description?: string }>> {
    const conn = this.connections.get(serverName);
    if (!conn) {
      throw new Error(`MCP server "${serverName}" is not connected.`);
    }
    const result = await conn.client.listTools();
    return result.tools.map((t) => ({
      name: t.name,
      description: t.description,
    }));
  }

  async callTool(
    serverName: string,
    toolName: string,
    args: Record<string, unknown> = {}
  ): Promise<string> {
    const conn = this.connections.get(serverName);
    if (!conn) {
      throw new Error(`MCP server "${serverName}" is not connected.`);
    }

    const result = await conn.client.callTool({
      name: toolName,
      arguments: args,
    });

    const contentItems = Array.isArray(result.content) ? result.content : [];
    const textParts = contentItems
      .filter((item): item is { type: "text"; text: string } => item.type === "text")
      .map((item) => item.text);

    return textParts.join("\n");
  }

  getConnectedServerNames(): string[] {
    return Array.from(this.connections.keys());
  }

  async closeAll(): Promise<void> {
    for (const conn of this.connections.values()) {
      await conn.client.close();
    }
    this.connections.clear();
  }
}
