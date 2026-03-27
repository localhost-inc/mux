import { fileURLToPath } from "node:url";
const cliPath = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
function buildEnv(overrides) {
    const env = {};
    for (const [key, value] of Object.entries(process.env)) {
        if (typeof value === "string")
            env[key] = value;
    }
    if (!overrides)
        return env;
    for (const [key, value] of Object.entries(overrides)) {
        if (value === undefined) {
            delete env[key];
        }
        else {
            env[key] = value;
        }
    }
    return env;
}
async function readStream(stream) {
    if (!stream)
        return "";
    return await new Response(stream).text();
}
function patternMatches(buffer, pattern) {
    if (typeof pattern === "string") {
        return buffer.includes(pattern);
    }
    pattern.lastIndex = 0;
    return pattern.test(buffer);
}
async function waitForStreamContains(stream, pattern, timeoutMs = 2000) {
    if (!stream) {
        throw new Error("Cannot wait for output on a null stream.");
    }
    let timeoutId;
    const timeout = new Promise((resolve) => {
        timeoutId = setTimeout(() => resolve("timeout"), timeoutMs);
    });
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const read = (async () => {
        while (true) {
            const { value, done } = await reader.read();
            if (done)
                return;
            buffer += decoder.decode(value, { stream: true });
            if (patternMatches(buffer, pattern))
                return;
        }
    })();
    const result = await Promise.race([
        read.then(() => "matched"),
        timeout,
    ]);
    if (timeoutId)
        clearTimeout(timeoutId);
    if (result === "timeout") {
        throw new Error(`Timed out waiting for output matching ${String(pattern)}.`);
    }
}
export function stripAnsi(value) {
    return value.replace(/\u001b\[[0-9;]*m/g, "");
}
export async function runMuxCli(options) {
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
export function spawnMuxCli(options) {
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
    const waitForStdout = (pattern, timeoutMs) => waitForStreamContains(stdoutStreams?.[1] ?? null, pattern, timeoutMs);
    const waitForStderr = (pattern, timeoutMs) => waitForStreamContains(stderrStreams?.[1] ?? null, pattern, timeoutMs);
    return { proc, stdout, stderr, waitForStdout, waitForStderr };
}
export async function waitForExit(proc, timeoutMs = 2000) {
    const timeout = new Promise((resolve) => {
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
//# sourceMappingURL=helpers.js.map