import { describe, expect, test } from "bun:test";
import { runMuxCli, stripAnsi } from "./helpers.js";
describe("mux stdio", () => {
    test("prefixes stdout lines", async () => {
        const cmd = 'printf "alpha\\n"; sleep 0.05; printf "beta\\n"';
        const result = await runMuxCli({
            args: ["--prefixes", "out", cmd],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const output = stripAnsi(result.stdout);
        expect(output).toContain("[out] alpha");
        expect(output).toContain("[out] beta");
    });
    test("prefixes stderr lines", async () => {
        const cmd = 'printf "err-one\\n" 1>&2; sleep 0.05; printf "err-two\\n" 1>&2';
        const result = await runMuxCli({
            args: ["--prefixes", "err", cmd],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const output = stripAnsi(result.stderr);
        expect(output).toContain("[err] err-one");
        expect(output).toContain("[err] err-two");
    });
    test("preserves blank lines", async () => {
        const cmd = 'printf "first\\n\\nsecond\\n"';
        const result = await runMuxCli({
            args: ["--prefixes", "gap", cmd],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const lines = stripAnsi(result.stdout).split(/\r?\n/);
        const emptyLineIndex = lines.findIndex((line) => line === "");
        expect(emptyLineIndex).toBeGreaterThanOrEqual(0);
    });
    test("continuation after blank line is indented", async () => {
        const cmd = 'printf "first\\n\\nsecond\\n"';
        const result = await runMuxCli({
            args: ["--prefixes", "gap", cmd],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const lines = stripAnsi(result.stdout).split(/\r?\n/);
        const continuation = lines.find((line) => line.trim() === "second");
        expect(continuation).toBe("      second");
        expect(lines).not.toContain("[gap] second");
    });
    test("ANSI prefix length does not drift", async () => {
        const cmd = 'printf "alpha\\n\\nbeta\\n"';
        const result = await runMuxCli({
            args: ["--prefixes", "aa", "--colors", "red", cmd],
            env: { MUX_COLOR: "1" },
        });
        expect(result.exitCode).toBe(0);
        const lines = stripAnsi(result.stdout).split(/\r?\n/);
        const continuation = lines.find((line) => line.trim() === "beta");
        expect(continuation).toBe("     beta");
    });
});
//# sourceMappingURL=stdio.test.js.map