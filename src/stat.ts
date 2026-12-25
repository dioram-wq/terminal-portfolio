// stat prints metadata for files and directories in the read-only virtual
// filesystem. A regular file shows the path, type, UTF-8 byte size, line
// count, word count, and read-only permissions. A directory shows the path,
// type, direct entry count, and read-only permissions. -t prints one compact
// line per path. Paths resolve from the current directory. stat does not
// read a pipe.

import { inspectPath } from './filesystem.ts'

export type StatOutput = {
  ok: boolean
  lines: readonly string[]
}

const FILE_PERMISSIONS = 'r--r--r--'
const DIRECTORY_PERMISSIONS = 'r-xr-xr-x'

type FileStat = {
  kind: 'file'
  path: string
  bytes: number
  lines: number
  words: number
}

type DirectoryStat = {
  kind: 'directory'
  path: string
  entries: number
}

type PathStat = FileStat | DirectoryStat

function invalidOption(flag: string): string {
  return `stat: invalid option -- '${flag}'`
}

function pathError(
  path: string,
  reason: 'missing' | 'not_directory',
): string {
  if (reason === 'missing') {
    return `stat: ${path}: No such file or directory`
  }
  return `stat: ${path}: Not a directory`
}

// Each stored line is one line cat would print, and its newline is part of
// the file. Byte size is the UTF-8 length of that text.
export function utf8ByteLength(lines: readonly string[]): number {
  const encoder = new TextEncoder()
  let bytes = 0
  for (const line of lines) {
    bytes += encoder.encode(line).byteLength + 1
  }
  return bytes
}

export function wordCount(lines: readonly string[]): number {
  let words = 0
  for (const line of lines) {
    words += line.split(/\s+/).filter((word) => word !== '').length
  }
  return words
}

function fileStat(path: string, lines: readonly string[]): FileStat {
  return {
    kind: 'file',
    path,
    bytes: utf8ByteLength(lines),
    lines: lines.length,
    words: wordCount(lines),
  }
}

function directoryStat(path: string, entries: number): DirectoryStat {
  return { kind: 'directory', path, entries }
}

export function formatStat(info: PathStat, terse = false): string[] {
  if (terse) {
    if (info.kind === 'file') {
      return [
        `${info.path} regular file ${info.bytes} ${info.lines} ${info.words} ${FILE_PERMISSIONS}`,
      ]
    }
    return [
      `${info.path} directory ${info.entries} ${DIRECTORY_PERMISSIONS}`,
    ]
  }

  if (info.kind === 'file') {
    return [
      `File: ${info.path}`,
      'Type: regular file',
      `Size: ${info.bytes} bytes`,
      `Lines: ${info.lines}`,
      `Words: ${info.words}`,
      `Access: ${FILE_PERMISSIONS}`,
    ]
  }

  return [
    `File: ${info.path}`,
    'Type: directory',
    `Entries: ${info.entries}`,
    `Access: ${DIRECTORY_PERMISSIONS}`,
  ]
}

function parseStatArgs(
  args: readonly string[],
):
  | { ok: true; terse: boolean; paths: string[] }
  | { ok: false; message: string } {
  let terse = false
  let optionsDone = false
  const paths: string[] = []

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

    paths.push(arg)
  }

  if (paths.length === 0) {
    return { ok: false, message: 'stat: missing operand' }
  }

  return { ok: true, terse, paths }
}

export function statLines(args: readonly string[], cwd = ''): StatOutput {
  const parsed = parseStatArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const blocks: string[][] = []
  let ok = true

  for (const target of parsed.paths) {
    const found = inspectPath(target, cwd)
    if (!found.ok) {
      ok = false
      blocks.push([pathError(target, found.reason)])
      continue
    }

    const info =
      found.kind === 'file'
        ? fileStat(target, found.lines)
        : directoryStat(target, found.entries)
    blocks.push(formatStat(info, parsed.terse))
  }

  const lines: string[] = []
  for (const block of blocks) {
    if (!parsed.terse && lines.length > 0) {
      lines.push('')
    }
    lines.push(...block)
  }
  return { ok, lines }
}
