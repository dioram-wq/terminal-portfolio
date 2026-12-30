// which prints each name that is a command in this shell. There is no PATH,
// so a found name is printed as itself. which does not read a pipe.

import { KNOWN_COMMANDS } from './commandParser.ts'

export type WhichOutput = {
  ok: boolean
  lines: readonly string[]
}

function invalidOption(flag: string): string {
  return `which: invalid option -- '${flag}'`
}

function parseWhichArgs(
  args: readonly string[],
): { ok: true; names: string[] } | { ok: false; message: string } {
  let optionsDone = false
  const names: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      return { ok: false, message: invalidOption(arg[1] ?? '') }
    }

    names.push(arg)
  }

  if (names.length === 0) {
    return { ok: false, message: 'which: missing operand' }
  }

  return { ok: true, names }
}

export function whichLines(
  args: readonly string[],
  commands: readonly string[] = KNOWN_COMMANDS,
): WhichOutput {
  const parsed = parseWhichArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const lines: string[] = []
  let ok = true

  for (const name of parsed.names) {
    if (commands.includes(name)) {
      lines.push(name)
      continue
    }
    ok = false
    lines.push(`which: ${name}: not found`)
  }

  return { ok, lines }
}
