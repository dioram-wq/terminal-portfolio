// type reports how each name would be interpreted. A known name is a shell
// command. This shell has no aliases. -t prints the kind, command. type does
// not read a pipe.

import { KNOWN_COMMANDS } from './commandParser.ts'

export type TypeOutput = {
  ok: boolean
  lines: readonly string[]
}

function invalidOption(flag: string): string {
  return `type: invalid option -- '${flag}'`
}

function parseTypeArgs(
  args: readonly string[],
):
  | { ok: true; terse: boolean; names: string[] }
  | { ok: false; message: string } {
  let terse = false
  let optionsDone = false
  const names: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 't') {
          terse = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    names.push(arg)
  }

  if (names.length === 0) {
    return { ok: false, message: 'type: missing operand' }
  }

  return { ok: true, terse, names }
}

export function typeLines(
  args: readonly string[],
  commands: readonly string[] = KNOWN_COMMANDS,
): TypeOutput {
  const parsed = parseTypeArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const lines: string[] = []
  let ok = true

  for (const name of parsed.names) {
    if (commands.includes(name)) {
      lines.push(parsed.terse ? 'command' : `${name} is a shell command`)
      continue
    }
    ok = false
    lines.push(`type: ${name}: not found`)
  }

  return { ok, lines }
}
