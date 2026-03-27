#!/usr/bin/env bun

import { formatCommandHelp, parseFlags } from "@localhost-inc/cmd";

import command from "./commands/run.js";

async function main() {
  const argv = Bun.argv.slice(2);

  const helpRequested = argv.some(
    (arg) => arg === "--help" || arg === "-h",
  );

  if (helpRequested) {
    console.log(formatCommandHelp("mux", null, command));
    return 0;
  }

  const flagArgs: string[] = [];
  const positionals: string[] = [];
  let sawFlag = false;

  for (const arg of argv) {
    if (!sawFlag && (arg === "--" || arg.startsWith("-"))) {
      sawFlag = true;
    }
    if (sawFlag) {
      flagArgs.push(arg);
    } else {
      positionals.push(arg);
    }
  }

  const parsed = parseFlags(flagArgs, command.input, { positionals });
  const result = command.input.safeParse(parsed.data);

  if (!result.success) {
    for (const issue of result.error.issues) {
      const path = issue.path.length > 0 ? issue.path.join(".") : "args";
      console.error(`- ${path}: ${issue.message}`);
    }
    return 1;
  }

  return (
    (await command.run(result.data, {
      argv,
      cliName: "mux",
      commandPath: null,
      positionals,
      stderr: (msg) => console.error(msg),
      stdout: (msg) => console.log(msg),
    })) ?? 0
  );
}

const code = await main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  return 1;
});

if (code !== 0) process.exit(code);
