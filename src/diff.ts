// diff compares two files line by line. The comparison uses a longest
// common subsequence, so the edit script is deterministic: a tie prefers
// deleting a line from the first file. Default output is the classic
// format, with hunk headers such as 1c1, then < lines from FILE1 and >
// lines from FILE2. -u prints a unified diff with three context lines.
// -q prints only that the files differ. -i ignores case when comparing
// lines and still prints the original text. Identical files print nothing.
// Paths resolve from the current directory. diff does not read a pipe.

import { storedFile } from './filesystem.ts'

export const UNIFIED_CONTEXT = 3

export type DiffOutput = {
  ok: boolean
  lines: readonly string[]
}

export type DiffEdit =
  | { kind: 'equal'; left: string; right: string }
  | { kind: 'delete'; left: string }
  | { kind: 'insert'; right: string }

type DiffFlags = {
  unified: boolean
  brief: boolean
  ignoreCase: boolean
}

type DiffRequest = DiffFlags & {
  leftPath: string
  rightPath: string
}

function comparable(line: string, ignoreCase: boolean): string {
  return ignoreCase ? line.toLowerCase() : line
}

function invalidOption(flag: string): string {
  return `diff: invalid option -- '${flag}'`
}

function pathError(
  path: string,
  reason: 'missing' | 'not_directory' | 'directory',
): string {
  if (reason === 'missing') {
    return `diff: ${path}: No such file or directory`
  }
  if (reason === 'not_directory') {
    return `diff: ${path}: Not a directory`
  }
  return `diff: ${path}: Is a directory`
}

function rangeHeader(start: number, count: number): string {
  if (count === 1) {
    return String(start)
  }
  return `${start},${start + count - 1}`
}

function unifiedRange(start: number, count: number): string {
  if (count === 0) {
    return `${start},0`
  }
  if (count === 1) {
    return String(start)
  }
  return `${start},${count}`
}

// The table stores LCS length from each suffix, so a forward walk can
// prefer a deletion when both directions keep the same remaining length.
export function diffEdits(
  left: readonly string[],
  right: readonly string[],
  ignoreCase = false,
): DiffEdit[] {
  const leftCount = left.length
  const rightCount = right.length
  const lengths: number[][] = Array.from({ length: leftCount + 1 }, () =>
    Array.from({ length: rightCount + 1 }, () => 0),
  )

  for (let i = leftCount - 1; i >= 0; i -= 1) {
    for (let j = rightCount - 1; j >= 0; j -= 1) {
      const row = lengths[i]
      const nextRow = lengths[i + 1]
      if (!row || !nextRow) {
        continue
      }
      if (
        comparable(left[i] ?? '', ignoreCase) ===
        comparable(right[j] ?? '', ignoreCase)
      ) {
        row[j] = (nextRow[j + 1] ?? 0) + 1
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0)
      }
    }
  }

  const edits: DiffEdit[] = []
  let i = 0
  let j = 0
  while (i < leftCount && j < rightCount) {
    const leftLine = left[i] ?? ''
    const rightLine = right[j] ?? ''
    if (comparable(leftLine, ignoreCase) === comparable(rightLine, ignoreCase)) {
      edits.push({ kind: 'equal', left: leftLine, right: rightLine })
      i += 1
      j += 1
      continue
    }

    const deleteLength = lengths[i + 1]?.[j] ?? 0
    const insertLength = lengths[i]?.[j + 1] ?? 0
    if (deleteLength >= insertLength) {
      edits.push({ kind: 'delete', left: leftLine })
      i += 1
    } else {
      edits.push({ kind: 'insert', right: rightLine })
      j += 1
    }
  }

  while (i < leftCount) {
    edits.push({ kind: 'delete', left: left[i] ?? '' })
    i += 1
  }
  while (j < rightCount) {
    edits.push({ kind: 'insert', right: right[j] ?? '' })
    j += 1
  }
  return edits
}

export function filesEqual(
  left: readonly string[],
  right: readonly string[],
  ignoreCase = false,
): boolean {
  if (left.length !== right.length) {
    return false
  }
  return left.every(
    (line, index) =>
      comparable(line, ignoreCase) === comparable(right[index] ?? '', ignoreCase),
  )
}

type ClassicHunk = {
  leftStart: number
  leftLines: string[]
  rightStart: number
  rightLines: string[]
}

function classicHunks(edits: readonly DiffEdit[]): ClassicHunk[] {
  const hunks: ClassicHunk[] = []
  let leftLine = 0
  let rightLine = 0
  let current: ClassicHunk | null = null

  const flush = (): void => {
    if (current) {
      hunks.push(current)
      current = null
    }
  }

  for (const edit of edits) {
    if (edit.kind === 'equal') {
      flush()
      leftLine += 1
      rightLine += 1
      continue
    }

    if (!current) {
      current = {
        leftStart: leftLine + 1,
        leftLines: [],
        rightStart: rightLine + 1,
        rightLines: [],
      }
    }

    if (edit.kind === 'delete') {
      current.leftLines.push(edit.left)
      leftLine += 1
    } else {
      current.rightLines.push(edit.right)
      rightLine += 1
    }
  }
  flush()
  return hunks
}

export function classicDiff(
  left: readonly string[],
  right: readonly string[],
  ignoreCase = false,
): string[] {
  if (filesEqual(left, right, ignoreCase)) {
    return []
  }

  const lines: string[] = []

  for (const hunk of classicHunks(diffEdits(left, right, ignoreCase))) {
    const leftCount = hunk.leftLines.length
    const rightCount = hunk.rightLines.length
    const leftBefore = hunk.leftStart - 1
    const rightBefore = hunk.rightStart - 1

    if (leftCount > 0 && rightCount === 0) {
      lines.push(`${rangeHeader(hunk.leftStart, leftCount)}d${rightBefore}`)
      lines.push(...hunk.leftLines.map((line) => `< ${line}`))
    } else if (leftCount === 0 && rightCount > 0) {
      lines.push(`${leftBefore}a${rangeHeader(hunk.rightStart, rightCount)}`)
      lines.push(...hunk.rightLines.map((line) => `> ${line}`))
    } else {
      lines.push(
        `${rangeHeader(hunk.leftStart, leftCount)}c${rangeHeader(hunk.rightStart, rightCount)}`,
      )
      lines.push(...hunk.leftLines.map((line) => `< ${line}`))
      lines.push('---')
      lines.push(...hunk.rightLines.map((line) => `> ${line}`))
    }
  }

  return lines
}

type NumberedEdit = DiffEdit & {
  leftIndex: number
  rightIndex: number
}

function numberedEdits(edits: readonly DiffEdit[]): NumberedEdit[] {
  const numbered: NumberedEdit[] = []
  let leftIndex = 0
  let rightIndex = 0
  for (const edit of edits) {
    if (edit.kind === 'equal') {
      leftIndex += 1
      rightIndex += 1
      numbered.push({ ...edit, leftIndex, rightIndex })
      continue
    }
    if (edit.kind === 'delete') {
      leftIndex += 1
      numbered.push({ ...edit, leftIndex, rightIndex })
      continue
    }
    rightIndex += 1
    numbered.push({ ...edit, leftIndex, rightIndex })
  }
  return numbered
}

type UnifiedHunk = {
  from: number
  to: number
}

function unifiedHunks(
  numbered: readonly NumberedEdit[],
  context: number,
): UnifiedHunk[] {
  const changeIndexes: number[] = []
  for (let index = 0; index < numbered.length; index += 1) {
    if (numbered[index]?.kind !== 'equal') {
      changeIndexes.push(index)
    }
  }
  if (changeIndexes.length === 0) {
    return []
  }

  const hunks: UnifiedHunk[] = []
  let from = Math.max(0, (changeIndexes[0] ?? 0) - context)
  let to = Math.min(numbered.length - 1, (changeIndexes[0] ?? 0) + context)

  for (let index = 1; index < changeIndexes.length; index += 1) {
    const change = changeIndexes[index] ?? 0
    const nextFrom = Math.max(0, change - context)
    const nextTo = Math.min(numbered.length - 1, change + context)
    if (nextFrom <= to + 1) {
      to = nextTo
      continue
    }
    hunks.push({ from, to })
    from = nextFrom
    to = nextTo
  }
  hunks.push({ from, to })
  return hunks
}

function hunkSide(
  numbered: readonly NumberedEdit[],
  from: number,
  to: number,
  side: 'left' | 'right',
): { start: number; count: number } {
  let count = 0
  let first = 0
  let before = 0

  for (let index = 0; index < numbered.length; index += 1) {
    const edit = numbered[index]
    if (!edit) {
      continue
    }
    const onSide =
      side === 'left' ? edit.kind !== 'insert' : edit.kind !== 'delete'
    if (index < from) {
      if (onSide) {
        before += 1
      }
      continue
    }
    if (index > to) {
      break
    }
    if (!onSide) {
      continue
    }
    count += 1
    if (first === 0) {
      first = side === 'left' ? edit.leftIndex : edit.rightIndex
    }
  }

  if (count === 0) {
    return { start: before, count: 0 }
  }
  return { start: first, count }
}

export function unifiedDiff(
  leftPath: string,
  rightPath: string,
  left: readonly string[],
  right: readonly string[],
  ignoreCase = false,
  context = UNIFIED_CONTEXT,
): string[] {
  if (filesEqual(left, right, ignoreCase)) {
    return []
  }

  const numbered = numberedEdits(diffEdits(left, right, ignoreCase))
  const lines = [`--- ${leftPath}`, `+++ ${rightPath}`]

  for (const hunk of unifiedHunks(numbered, context)) {
    const leftSide = hunkSide(numbered, hunk.from, hunk.to, 'left')
    const rightSide = hunkSide(numbered, hunk.from, hunk.to, 'right')
    lines.push(
      `@@ -${unifiedRange(leftSide.start, leftSide.count)} +${unifiedRange(rightSide.start, rightSide.count)} @@`,
    )
    for (let index = hunk.from; index <= hunk.to; index += 1) {
      const edit = numbered[index]
      if (!edit) {
        continue
      }
      if (edit.kind === 'equal') {
        lines.push(` ${edit.left}`)
      } else if (edit.kind === 'delete') {
        lines.push(`-${edit.left}`)
      } else {
        lines.push(`+${edit.right}`)
      }
    }
  }

  return lines
}

function parseDiffArgs(
  args: readonly string[],
): { ok: true; request: DiffRequest } | { ok: false; message: string } {
  let unified = false
  let brief = false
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
        if (flag === 'u') {
          unified = true
        } else if (flag === 'q') {
          brief = true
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
    return { ok: false, message: 'diff: missing operand' }
  }
  if (paths.length > 2) {
    return { ok: false, message: 'diff: too many arguments' }
  }

  return {
    ok: true,
    request: {
      unified,
      brief,
      ignoreCase,
      leftPath: paths[0] ?? '',
      rightPath: paths[1] ?? '',
    },
  }
}

export function diffLines(args: readonly string[], cwd = ''): DiffOutput {
  const parsed = parseDiffArgs(args)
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

  if (request.brief) {
    if (filesEqual(left.lines, right.lines, request.ignoreCase)) {
      return { ok: true, lines: [] }
    }
    return {
      ok: true,
      lines: [`Files ${request.leftPath} and ${request.rightPath} differ`],
    }
  }

  if (request.unified) {
    return {
      ok: true,
      lines: unifiedDiff(
        request.leftPath,
        request.rightPath,
        left.lines,
        right.lines,
        request.ignoreCase,
      ),
    }
  }

  return {
    ok: true,
    lines: classicDiff(left.lines, right.lines, request.ignoreCase),
  }
}
