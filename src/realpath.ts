// realpath prints the canonical absolute path of each operand in the
// read-only virtual filesystem. The virtual root is /. . and .. are
// resolved, and ~ is that same root. By default every component must exist.
// -m resolves the path without requiring it to exist. realpath does not
// read a pipe.

import { lexicalAbsolutePath, resolveExistingPath } from './filesystem.ts'

export type RealpathOutput = {
  ok: boolean
  lines: readonly string[]
}

function invalidOption(flag: string): string {
  return `realpath: invalid option -- '${flag}'`
}

function pathError(
  path: string,
  reason: 'missing' | 'not_directory',
): string {
  if (reason === 'missing') {
    return `realpath: ${path}: No such file or directory`
  }
  return `realpath: ${path}: Not a directory`
}

function parseRealpathArgs(
  args: readonly string[],
):
  | { ok: true; missing: boolean; paths: string[] }
  | { ok: false; message: string } {
  let missing = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'm') {
          missing = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    paths.push(arg)
  }

  if (paths.length === 0) {
    return { ok: false, message: 'realpath: missing operand' }
  }

  return { ok: true, missing, paths }
}

export function realpathLines(
  args: readonly string[],
  cwd = '',
): RealpathOutput {
  const parsed = parseRealpathArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const lines: string[] = []
  let ok = true

  for (const target of parsed.paths) {
    if (parsed.missing) {
      lines.push(lexicalAbsolutePath(target, cwd))
      continue
    }

    const found = resolveExistingPath(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError(target, found.reason))
      continue
    }
    lines.push(found.absolute)
  }

  return { ok, lines }
}
