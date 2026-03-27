import { describe, expect, test } from "bun:test";
import { runMuxCli, spawnMuxCli, stripAnsi, waitForExit } from "./helpers.js";
describe("mux process lifecycle", () => {
    test("starts all commands", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "one,two", 'printf "hello\\n"', 'printf "world\\n"'],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const output = stripAnsi(result.stdout);
        expect(output).toContain("[one] hello");
        expect(output).toContain("[two] world");
    });
    test("exits 0 on SIGINT", async () => {
        const cmd = 'trap "exit 0" INT; while :; do sleep 0.2; done';
        const { proc, stdout, stderr, waitForStdout } = spawnMuxCli({
            args: ["--prefixes", "sleep", cmd],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        await waitForStdout(`$ ${cmd}`, 4000);
        proc.kill("SIGINT");
        const exitCode = await waitForExit(proc, 4000);
        await Promise.all([stdout, stderr]);
        expect(exitCode).toBe(0);
    });
    test("propagates non-zero child exit", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "fail", "exit 2"],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(2);
        expect(result.stderr).toContain("mux: fail exited with code 2");
    });
    test("first exit triggers shutdown of remaining children", async () => {
        const slow = 'trap "echo term >&2; exit 0" TERM; while :; do sleep 0.2; done';
        const result = await runMuxCli({
            args: ["--prefixes", "fast,slow", "exit 0", slow],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const output = stripAnsi(result.stderr);
        expect(output).not.toContain("[slow] term");
    });
});
//# sourceMappingURL=process.test.js.map