import { fileURLToPath } from "node:url";

export type RunMuxResult = {
  stdout: string;
  stderr: string;
  exitCode: number;
};

export type RunMuxOptions = {
  args: string[];
  env?: Record<string, string | undefined>;
  cwd?: string;
};

const cliPath = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

function buildEnv(
  overrides?: Record<string, string | undefined>,
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") env[key] = value;
  }
  if (!overrides) return env;
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete env[key];
    } else {
      env[key] = value;
    }
  }
  return env;
}

async function readStream(
  stream: ReadableStream<Uint8Array> | null,
): Promise<string> {
  if (!stream) return "";
  return await new Response(stream).text();
}

function patternMatches(buffer: string, pattern: string | RegExp): boolean {
  if (typeof pattern === "string") {
    return buffer.includes(pattern);
  }
  pattern.lastIndex = 0;
  return pattern.test(buffer);
}

async function waitForStreamContains(
  stream: ReadableStream<Uint8Array> | null,
  pattern: string | RegExp,
  timeoutMs = 2000,
): Promise<void> {
  if (!stream) {
    throw new Error("Cannot wait for output on a null stream.");
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timeoutId = setTimeout(() => resolve("timeout"), timeoutMs);
  });

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const read = (async () => {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      if (patternMatches(buffer, pattern)) return;
    }
  })();

  const result = await Promise.race([
    read.then(() => "matched" as const),
    timeout,
  ]);
  if (timeoutId) clearTimeout(timeoutId);
  if (result === "timeout") {
    throw new Error(
      `Timed out waiting for output matching ${String(pattern)}.`,
    );
  }
}

export function stripAnsi(value: string): string {
  return value.replace(/\u001b\[[0-9;]*m/g, "");
}

export async function runMuxCli(options: RunMuxOptions): Promise<RunMuxResult> {
  const proc = Bun.spawn([process.execPath, cliPath, ...options.args], {
    cwd: options.cwd ?? process.cwd(),
    env: buildEnv(options.env),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    readStream(proc.stdout),
    readStream(proc.stderr),
    proc.exited,
  ]);

  return {
    stdout,
    stderr,
    exitCode,
  };
}

export function spawnMuxCli(options: RunMuxOptions) {
  const proc = Bun.spawn([process.execPath, cliPath, ...options.args], {
    cwd: options.cwd ?? process.cwd(),
    env: buildEnv(options.env),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });

  const stdoutStreams = proc.stdout?.tee();
  const stderrStreams = proc.stderr?.tee();

  const stdout = readStream(stdoutStreams?.[0] ?? null);
  const stderr = readStream(stderrStreams?.[0] ?? null);

  const waitForStdout = (pattern: string | RegExp, timeoutMs?: number) =>
    waitForStreamContains(stdoutStreams?.[1] ?? null, pattern, timeoutMs);
  const waitForStderr = (pattern: string | RegExp, timeoutMs?: number) =>
    waitForStreamContains(stderrStreams?.[1] ?? null, pattern, timeoutMs);

  return { proc, stdout, stderr, waitForStdout, waitForStderr };
}

export async function waitForExit(
  proc: Bun.Subprocess,
  timeoutMs = 2000,
): Promise<number> {
  const timeout = new Promise<"timeout">((resolve) => {
    const id = setTimeout(() => {
      clearTimeout(id);
      resolve("timeout");
    }, timeoutMs);
  });

  const result = await Promise.race([proc.exited, timeout]);
  if (result === "timeout") {
    proc.kill("SIGKILL");
    throw new Error(`Timed out waiting for mux exit after ${timeoutMs}ms.`);
  }
  return result;
}
