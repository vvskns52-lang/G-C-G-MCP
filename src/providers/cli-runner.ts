import { spawn } from "node:child_process";

export interface SpawnCommandOptions {
  command: string;
  args: string[];
  stdin?: string;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  onStdout?: (chunk: string) => void;
}

export interface SpawnCommandResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
}

/**
 * Runs a CLI binary safely without a shell, piping optional stdin and enforcing a timeout.
 */
export function runCliCommand(options: SpawnCommandOptions): Promise<SpawnCommandResult> {
  const {
    command,
    args,
    stdin,
    cwd = process.cwd(),
    env = process.env,
    timeoutMs = 5 * 60 * 1000,
    onStdout,
  } = options;

  return new Promise((resolve, reject) => {
    const start = Date.now();
    const child = spawn(command, args, {
      cwd,
      env,
      stdio: ["pipe", "pipe", "pipe"],
      shell: process.platform === "win32",
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill("SIGTERM");
        const detail = (stderr || stdout).trim().slice(-300);
        const suffix = detail ? ` | output: ${detail}` : "";
        reject(new Error(`Command "${command}" timed out after ${timeoutMs}ms${suffix}`));
      }
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");

    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
      onStdout?.(chunk);
    });

    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (err.code === "ENOENT") {
          reject(
            new Error(
              `CLI binary "${command}" was not found in PATH. Run "npm run doctor" for setup instructions.`
            )
          );
        } else {
          reject(err);
        }
      }
    });

    child.on("close", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: code,
          durationMs: Date.now() - start,
        });
      }
    });

    if (stdin !== undefined) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

/**
 * Checks whether a CLI binary exists and returns its first version line if available.
 */
export async function checkBinaryVersion(
  binary: string
): Promise<{ available: boolean; version?: string }> {
  try {
    const result = await runCliCommand({
      command: binary,
      args: ["--version"],
      timeoutMs: 15000,
    });
    const combined = (result.stdout || result.stderr).split("\n")[0]?.trim();
    return {
      available: result.exitCode === 0 && Boolean(combined),
      version: combined || undefined,
    };
  } catch {
    return { available: false };
  }
}

export function buildCombinedPrompt(prompt: string, systemPrompt?: string): string {
  if (!systemPrompt?.trim()) {
    return prompt;
  }
  return `[Role & Instructions]\n${systemPrompt.trim()}\n\n[Task]\n${prompt}`;
}
