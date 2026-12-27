// du prints the size of each path in the read-only virtual filesystem. A
// file's size is the character count wc -c prints, the same size ls -l shows.
// A directory's size is the sum of the files under it. With no path, du
// reports the current directory. Default output lists each subdirectory, then
// the argument. -a also lists files, -s prints only each argument, and -c
// adds a total. Paths resolve from the current directory. du does not read a
// pipe.

import { usageTree, type UsageChild } from './filesystem.ts'

export type DuOutput = {
  ok: boolean
  lines: readonly string[]
}

type DuFlags = {
  all: boolean
  summarize: boolean
  total: boolean
}

function invalidOption(flag: string): string {
  return `du: invalid option -- '${flag}'`
}

function pathError(
  path: string,
  reason: 'missing' | 'not_directory',
): string {
  if (reason === 'missing') {
    return `du: ${path}: No such file or directory`
  }
  return `du: ${path}: Not a directory`
}

function joinDisplay(prefix: string, name: string): string {
  return prefix.endsWith('/') ? `${prefix}${name}` : `${prefix}/${name}`
}

function formatUsage(size: number, path: string): string {
  return `${size}\t${path}`
}

function collectUsage(
  node: UsageChild,
  display: string,
  flags: DuFlags,
  lines: string[],
): void {
  if (node.kind === 'file') {
    lines.push(formatUsage(node.size, display))
    return
  }

  if (!flags.summarize) {
    for (const child of node.children) {
      const childPath = joinDisplay(display, child.name)
      if (child.kind === 'directory') {
        collectUsage(child, childPath, flags, lines)
      } else if (flags.all) {
        lines.push(formatUsage(child.size, childPath))
      }
    }
  }

  lines.push(formatUsage(node.size, display))
}

function parseDuArgs(
  args: readonly string[],
):
  | { ok: true; flags: DuFlags; paths: string[] }
  | { ok: false; message: string } {
  let all = false
  let summarize = false
  let total = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'a') {
          all = true
        } else if (flag === 's') {
          summarize = true
        } else if (flag === 'c') {
          total = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    paths.push(arg)
  }

  return {
    ok: true,
    flags: { all, summarize, total },
    paths: paths.length === 0 ? ['.'] : paths,
  }
}

export function duLines(args: readonly string[], cwd = ''): DuOutput {
  const parsed = parseDuArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const lines: string[] = []
  let ok = true
  let grandTotal = 0
  let counted = 0

  for (const target of parsed.paths) {
    const found = usageTree(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError(target, found.reason))
      continue
    }

    collectUsage(found.node, target, parsed.flags, lines)
    grandTotal += found.node.size
    counted += 1
  }

  if (parsed.flags.total && counted > 0) {
    lines.push(formatUsage(grandTotal, 'total'))
  }

  return { ok, lines }
}
