# @localhost-inc/mux

Run multiple commands in parallel with color-coded, prefixed output. Ships as a standalone binary.

## Install

```bash
bun add -g @localhost-inc/mux
```

## Usage

```bash
mux "bun run --filter api dev" "bun run --filter web dev"
```

```
[cmd1] $ bun run --filter api dev
[cmd2] $ bun run --filter web dev
[cmd2] ready on http://localhost:3000
[cmd1] listening on :8080
```

Each command gets a colored prefix. Output is interleaved line-by-line.

### Custom Prefixes

```bash
mux -p "api,web" "bun run --filter api dev" "bun run --filter web dev"
```

```
[api] $ bun run --filter api dev
[web] $ bun run --filter web dev
```

### Custom Colors

```bash
mux -p "api,web" -c "cyan,magenta" "echo hello" "echo world"
```

Available colors: `black`, `red`, `green`, `yellow`, `blue`, `magenta`, `cyan`, `white`, `gray`, `none`.

Default cycle: blue, green, magenta, cyan, yellow, red, gray.

## Behavior

- When any child exits, the remaining children are signaled to shut down.
- Non-zero exit from the first child to finish is propagated as the mux exit code.
- `SIGINT`/`SIGTERM` are forwarded to all children. mux exits `0` on interrupt.
- Output is suppressed during shutdown to keep the terminal clean.

## Color Control

| Variable | Effect |
|---|---|
| `MUX_COLOR=1` | Force colors on |
| `MUX_COLOR=0` | Force colors off |
| `NO_COLOR` | Disable colors (when `MUX_COLOR` is unset) |

## Flags

```
Usage: mux [args] [flags]

Run multiple commands with prefixed output.

Args: Commands to run.

Flags:
  -p, --prefixes <value>  Comma-separated process prefixes.
  -c, --colors <value>    Comma-separated process colors.
```

## License

MIT
