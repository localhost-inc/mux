type ColorName =
  | "black"
  | "red"
  | "green"
  | "yellow"
  | "blue"
  | "magenta"
  | "cyan"
  | "white"
  | "gray"
  | "none";

const colorCodes: Record<ColorName, string> = {
  black: "\u001b[30m",
  red: "\u001b[31m",
  green: "\u001b[32m",
  yellow: "\u001b[33m",
  blue: "\u001b[34m",
  magenta: "\u001b[35m",
  cyan: "\u001b[36m",
  white: "\u001b[37m",
  gray: "\u001b[90m",
  none: "",
};

const reset = "\u001b[0m";
const defaultColors: ColorName[] = [
  "blue",
  "green",
  "magenta",
  "cyan",
  "yellow",
  "red",
  "gray",
];

type Child = {
  name: string;
  proc: Bun.Subprocess<"inherit", "pipe", "pipe">;
};

function parseMuxColor(value: string | undefined): boolean | undefined {
  if (value === "1") return true;
  if (value === "0") return false;
  return undefined;
}

function shouldEnableColor(): boolean {
  const muxColor = parseMuxColor(process.env.MUX_COLOR);
  if (muxColor !== undefined) return muxColor;
  if (process.env.NO_COLOR !== undefined) return false;
  return true;
}

function resolveColor(name: string | undefined, colorEnabled: boolean): string {
  if (!colorEnabled || !name) return "";
  const key = name.toLowerCase() as ColorName;
  return colorCodes[key] ?? "";
}

function writeWithPrefix(
  output: NodeJS.WritableStream,
  prefix: string,
  line: string,
): boolean {
  if (line.length === 0) {
    output.write("\n");
    return true;
  }
  output.write(`${prefix}${line}\n`);
  return false;
}

function stripAnsi(value: string) {
  const esc = String.fromCharCode(27);
  return value.replace(new RegExp(`${esc}\\[[0-9;]*m`, "g"), "");
}

function toContinuationPrefix(prefix: string) {
  const visible = stripAnsi(prefix);
  return " ".repeat(visible.length);
}

async function pipeStream(
  stream: ReadableStream<Uint8Array>,
  prefix: string,
  output: NodeJS.WritableStream,
  shouldWrite: () => boolean,
) {
  const decoder = new TextDecoder();
  const reader = stream.getReader();
  let buffer = "";
  const continuation = toContinuationPrefix(prefix);
  let lastLineEmpty = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n/);
    buffer = parts.pop() ?? "";
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      if (part === undefined) {
        continue;
      }
      if (!shouldWrite()) {
        continue;
      }
      const isFirst = index === 0;
      const linePrefix = lastLineEmpty
        ? continuation
        : isFirst
          ? prefix
          : continuation;
      lastLineEmpty = writeWithPrefix(output, linePrefix, part);
    }
    if (parts.length === 0 && buffer.length > 0) {
      if (!shouldWrite()) {
        buffer = "";
        continue;
      }
      const linePrefix = lastLineEmpty ? continuation : prefix;
      lastLineEmpty = writeWithPrefix(output, linePrefix, buffer);
      buffer = "";
    }
  }

  if (buffer.length > 0) {
    if (!shouldWrite()) {
      return;
    }
    const linePrefix = lastLineEmpty ? continuation : prefix;
    writeWithPrefix(output, linePrefix, buffer);
  }
}

function buildPrefix(
  name: string,
  colorName: string | undefined,
  colorEnabled: boolean,
) {
  const color = resolveColor(colorName, colorEnabled);
  if (color) return `${color}[${name}]${reset} `;
  return `[${name}] `;
}

function parseList(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function runMux(options: {
  commands: string[];
  prefixes?: string;
  colors?: string;
}) {
  const colorEnabled = shouldEnableColor();
  const commands = options.commands;
  const names = parseList(options.prefixes);
  const colors = parseList(options.colors);

  if (commands.length === 0) {
    throw new Error("At least one command is required.");
  }

  if (names && names.length !== commands.length) {
    throw new Error(
      `--prefixes count (${names.length}) must match commands (${commands.length}).`,
    );
  }

  if (colors && colors.length !== commands.length) {
    throw new Error(
      `--colors count (${colors.length}) must match commands (${commands.length}).`,
    );
  }

  const children: Child[] = [];
  const pipePromises: Promise<void>[] = [];
  let interrupted = false;
  let shuttingDown = false;
  let suppressOutput = false;
  const shutdownGraceMs = 50;
  const childEnv = {
    ...process.env,
    MUX_COLOR: colorEnabled ? "1" : "0",
  };

  function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return;
    shuttingDown = true;
    suppressOutput = true;
    for (const child of children) {
      child.proc.kill(signal);
    }
  }

  async function waitForOthersToExit(
    others: Child[],
    timeoutMs: number,
  ): Promise<boolean> {
    if (others.length === 0) return true;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<"timeout">((resolve) => {
      timeoutId = setTimeout(() => resolve("timeout"), timeoutMs);
    });
    const exited = Promise.all(others.map((child) => child.proc.exited)).then(
      () => "exited" as const,
    );
    const result = await Promise.race([exited, timeout]);
    if (timeoutId) clearTimeout(timeoutId);
    return result === "exited";
  }

  process.on("SIGINT", () => {
    interrupted = true;
    shutdown("SIGINT");
  });

  process.on("SIGTERM", () => {
    interrupted = true;
    shutdown("SIGTERM");
  });

  for (const [index, command] of commands.entries()) {
    const name = names?.[index] ?? `cmd${index + 1}`;
    const defaultColor = defaultColors[index % defaultColors.length] ?? "none";
    const colorName = colors?.[index] ?? defaultColor;
    const prefix = buildPrefix(name, colorName, colorEnabled);

    writeWithPrefix(process.stdout, prefix, `$ ${command}`);

    const proc = Bun.spawn(["sh", "-c", command], {
      cwd: process.cwd(),
      stdin: "inherit",
      stdout: "pipe",
      stderr: "pipe",
      env: childEnv,
    });

    const shouldWrite = () => !suppressOutput;
    pipePromises.push(
      pipeStream(proc.stdout, prefix, process.stdout, shouldWrite),
    );
    pipePromises.push(
      pipeStream(proc.stderr, prefix, process.stderr, shouldWrite),
    );

    children.push({ name, proc });
  }

  const firstExit = await Promise.race(
    children.map(async (child) => {
      const code = await child.proc.exited;
      return { child, name: child.name, code };
    }),
  );

  if (!interrupted) {
    const others = children.filter((child) => child !== firstExit.child);
    if (others.length > 0 && firstExit.code === 0) {
      const exited = await waitForOthersToExit(others, shutdownGraceMs);
      if (!exited) shutdown("SIGTERM");
    } else {
      shutdown("SIGTERM");
    }
  }

  await Promise.all(children.map(async (child) => child.proc.exited));

  await Promise.allSettled(pipePromises);

  if (interrupted) {
    process.exitCode = 0;
    return;
  }

  if (firstExit.code !== 0) {
    process.stderr.write(
      `mux: ${firstExit.name} exited with code ${firstExit.code ?? "unknown"}\n`,
    );
    process.exitCode = typeof firstExit.code === "number" ? firstExit.code : 1;
    return;
  }

  process.exitCode = 0;
}
