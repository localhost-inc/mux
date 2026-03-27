import { describe, expect, test } from "bun:test";
import { runMuxCli, stripAnsi } from "./helpers.js";
const cmdOne = 'printf "one\\n"';
const cmdTwo = 'printf "two\\n"';
describe("mux flags", () => {
    test("parses --prefixes comma list", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "alpha,beta", cmdOne, cmdTwo],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const output = stripAnsi(result.stdout);
        expect(output).toContain("[alpha] one");
        expect(output).toContain("[beta] two");
    });
    test("parses -p alias comma list", async () => {
        const result = await runMuxCli({
            args: ["-p", "left,right", cmdOne, cmdTwo],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        const output = stripAnsi(result.stdout);
        expect(output).toContain("[left] one");
        expect(output).toContain("[right] two");
    });
    test("parses --colors comma list", async () => {
        const result = await runMuxCli({
            args: [
                "--prefixes",
                "alpha,beta",
                "--colors",
                "red,green",
                cmdOne,
                cmdTwo,
            ],
            env: { MUX_COLOR: "1" },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("\u001b[31m[alpha]\u001b[0m ");
        expect(result.stdout).toContain("\u001b[32m[beta]\u001b[0m ");
    });
    test("errors when prefix count mismatches commands", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "only", cmdOne, cmdTwo],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("--prefixes count (1) must match commands (2).");
    });
    test("errors when color count mismatches commands", async () => {
        const result = await runMuxCli({
            args: ["--colors", "red", cmdOne, cmdTwo],
            env: { MUX_COLOR: "1" },
        });
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("--colors count (1) must match commands (2).");
    });
    test("prints help output", async () => {
        const result = await runMuxCli({
            args: ["--help"],
            env: { MUX_COLOR: undefined, FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Usage: mux");
        expect(result.stdout).toContain("Run multiple commands with prefixed output.");
        expect(result.stdout).toContain("--prefixes");
        expect(result.stdout).toContain("--colors");
    });
});
//# sourceMappingURL=flags.test.js.map