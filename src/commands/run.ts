import { z } from "zod";
import { defineCommand, defineFlag } from "@localhost-inc/cmd";

import { runMux } from "../run.js";

const input = z.object({
  prefixes: defineFlag(
    z.string().optional().describe("Comma-separated process prefixes."),
    {
      aliases: ["p"],
    },
  ),
  colors: defineFlag(
    z.string().optional().describe("Comma-separated process colors."),
    {
      aliases: ["c"],
    },
  ),
  args: z.array(z.string()).describe("Commands to run."),
});

export default defineCommand({
  description: "Run multiple commands with prefixed output.",
  input,
  run: async (options) => {
    await runMux({
      commands: options.args,
      ...(options.prefixes !== undefined && { prefixes: options.prefixes }),
      ...(options.colors !== undefined && { colors: options.colors }),
    });
  },
});
