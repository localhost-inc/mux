import { describe, expect, test } from "bun:test";
import { runMuxCli, stripAnsi } from "./helpers.js";
describe("mux colors", () => {
    test("applies colors without FORCE_COLOR", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "one", "--colors", "red", 'printf "x\\n"'],
            env: { MUX_COLOR: undefined, FORCE_COLOR: "0", NO_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("\u001b[31m[one]\u001b[0m ");
    });
    test("MUX_COLOR=0 disables colors", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "one", "--colors", "red", 'printf "x\\n"'],
            env: { MUX_COLOR: "0", FORCE_COLOR: undefined, NO_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stdout).not.toContain("\u001b[");
        expect(stripAnsi(result.stdout)).toContain("[one] x");
    });
    test("NO_COLOR disables colors when MUX_COLOR is unset", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "one", "--colors", "red", 'printf "x\\n"'],
            env: { MUX_COLOR: undefined, NO_COLOR: "1", FORCE_COLOR: undefined },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stdout).not.toContain("\u001b[");
        expect(stripAnsi(result.stdout)).toContain("[one] x");
    });
    test("none disables coloring", async () => {
        const result = await runMuxCli({
            args: ["--prefixes", "one", "--colors", "none", 'printf "x\\n"'],
            env: { MUX_COLOR: "1" },
        });
        expect(result.exitCode).toBe(0);
        expect(result.stdout).not.toContain("\u001b[");
    });
});
//# sourceMappingURL=colors.test.js.map