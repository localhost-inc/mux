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
export declare function stripAnsi(value: string): string;
export declare function runMuxCli(options: RunMuxOptions): Promise<RunMuxResult>;
export declare function spawnMuxCli(options: RunMuxOptions): {
    proc: Bun.Subprocess<"ignore", "pipe", "pipe">;
    stdout: Promise<string>;
    stderr: Promise<string>;
    waitForStdout: (pattern: string | RegExp, timeoutMs?: number) => Promise<void>;
    waitForStderr: (pattern: string | RegExp, timeoutMs?: number) => Promise<void>;
};
export declare function waitForExit(proc: Bun.Subprocess, timeoutMs?: number): Promise<number>;
//# sourceMappingURL=helpers.d.ts.map