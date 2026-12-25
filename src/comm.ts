// comm compares two sorted files line by line. Default output is three
// tab-separated columns: lines unique to FILE1, lines unique to FILE2, and
// lines common to both. -1, -2, and -3 suppress those columns. -i ignores
// case when comparing lines and still prints the original text. Paths
// resolve from the current directory. comm does not read a pipe.

import { storedFile } from './filesystem.ts'

export type CommOutput = {
  ok: boolean
  lines: readonly string[]
}

type CommFlags = {
  showFirst: boolean
  showSecond: boolean
  showCommon: boolean
  ignoreCase: boolean
}

type CommRequest = CommFlags & {
  leftPath: string
  rightPath: string
}

function comparable(line: string, ignoreCase: boolean): string {
  return ignoreCase ? line.toLowerCase() : line
}

function compareLines(
  left: string,
  right: string,
  ignoreCase: boolean,
): number {
  const leftKey = comparable(left, ignoreCase)
  const rightKey = comparable(right, ignoreCase)
  if (leftKey === rightKey) {
    return 0
  }
  return leftKey < rightKey ? -1 : 1
}

function invalidOption(flag: string): string {
  return `comm: invalid option -- '${flag}'`
}

function pathError(
  path: string,
  reason: 'missing' | 'not_directory' | 'directory',
): string {
  if (reason === 'missing') {
    return `comm: ${path}: No such file or directory`
  }
  if (reason === 'not_directory') {
    return `comm: ${path}: Not a directory`
  }
  return `comm: ${path}: Is a directory`
}

function formatColumn(
  line: string,
  column: 1 | 2 | 3,
  flags: CommFlags,
): string | null {
  if (column === 1) {
    return flags.showFirst ? line : null
  }
  if (column === 2) {
    if (!flags.showSecond) {
      return null
    }
    return flags.showFirst ? `\t${line}` : line
  }
  if (!flags.showCommon) {
    return null
  }
  const tabs = `${flags.showFirst ? '\t' : ''}${flags.showSecond ? '\t' : ''}`
  return `${tabs}${line}`
}

export function commColumns(
  left: readonly string[],
  right: readonly string[],
  flags: CommFlags = {
    showFirst: true,
    showSecond: true,
    showCommon: true,
    ignoreCase: false,
  },
): string[] {
  const lines: string[] = []
  let i = 0
  let j = 0

  const emit = (line: string, column: 1 | 2 | 3): void => {
    const formatted = formatColumn(line, column, flags)
    if (formatted !== null) {
      lines.push(formatted)
    }
  }

  while (i < left.length && j < right.length) {
    const leftLine = left[i] ?? ''
    const rightLine = right[j] ?? ''
    const order = compareLines(leftLine, rightLine, flags.ignoreCase)
    if (order < 0) {
      emit(leftLine, 1)
      i += 1
      continue
    }
    if (order > 0) {
      emit(rightLine, 2)
      j += 1
      continue
    }
    emit(leftLine, 3)
    i += 1
    j += 1
  }

  while (i < left.length) {
    emit(left[i] ?? '', 1)
    i += 1
  }
  while (j < right.length) {
    emit(right[j] ?? '', 2)
    j += 1
  }

  return lines
}

function parseCommArgs(
  args: readonly string[],
): { ok: true; request: CommRequest } | { ok: false; message: string } {
  let showFirst = true
  let showSecond = true
  let showCommon = true
  let ignoreCase = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === '1') {
          showFirst = false
        } else if (flag === '2') {
          showSecond = false
        } else if (flag === '3') {
          showCommon = false
        } else if (flag === 'i') {
          ignoreCase = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    paths.push(arg)
  }

  if (paths.length < 2) {
    return { ok: false, message: 'comm: missing operand' }
  }
  if (paths.length > 2) {
    return { ok: false, message: 'comm: too many arguments' }
  }

  return {
    ok: true,
    request: {
      showFirst,
      showSecond,
      showCommon,
      ignoreCase,
      leftPath: paths[0] ?? '',
      rightPath: paths[1] ?? '',
    },
  }
}

export function commLines(args: readonly string[], cwd = ''): CommOutput {
  const parsed = parseCommArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const { request } = parsed
  const left = storedFile(request.leftPath, cwd)
  const right = storedFile(request.rightPath, cwd)
  const errors: string[] = []
  if (!left.ok) {
    errors.push(pathError(request.leftPath, left.reason))
  }
  if (!right.ok) {
    errors.push(pathError(request.rightPath, right.reason))
  }
  if (!left.ok || !right.ok) {
    return { ok: false, lines: errors }
  }

  return {
    ok: true,
    lines: commColumns(left.lines, right.lines, {
      showFirst: request.showFirst,
      showSecond: request.showSecond,
      showCommon: request.showCommon,
      ignoreCase: request.ignoreCase,
    }),
  }
}
