import { about, projects, resume, type Project } from './content.ts'

type FsFile = {
  kind: 'file'
  name: string
  lines: readonly string[]
}

type FsDirectory = {
  kind: 'directory'
  name: string
  children: readonly FsNode[]
}

type FsNode = FsFile | FsDirectory

type LookupResult =
  | { ok: true; node: FsNode }
  | { ok: false; reason: 'missing' | 'not_directory' }

const projectNameWidth = projects.reduce(
  (longest, project) => Math.max(longest, project.name.length),
  0,
)

function projectFileLines(project: Project): readonly string[] {
  return [
    `${project.name.padEnd(projectNameWidth)}  ${project.description}`,
    `${''.padEnd(projectNameWidth)}  ${project.url}`,
  ]
}

const projectEntries = projects.map((project) => ({
  project,
  lines: projectFileLines(project),
}))

const aboutFile: FsFile = {
  kind: 'file',
  name: 'about.txt',
  lines: [about.name, about.introduction, about.focus],
}

const resumeFile: FsFile = {
  kind: 'file',
  name: 'resume.txt',
  lines: resume.flatMap((section, index) => {
    const lines = [
      section.heading,
      ...section.lines.map((line) => `  ${line}`),
    ]
    return index < resume.length - 1 ? [...lines, ''] : lines
  }),
}

function byName(nodes: readonly FsNode[]): FsNode[] {
  return [...nodes].sort((left, right) => {
    if (left.name < right.name) {
      return -1
    }
    if (left.name > right.name) {
      return 1
    }
    return 0
  })
}

const root: FsDirectory = {
  kind: 'directory',
  name: '',
  children: byName([
    aboutFile,
    resumeFile,
    {
      kind: 'directory',
      name: 'projects',
      children: byName(
        projectEntries.map((entry) => ({
          kind: 'file' as const,
          name: `${entry.project.name}.txt`,
          lines: entry.lines,
        })),
      ),
    },
  ]),
}

export function aboutText(): readonly string[] {
  return aboutFile.lines
}

export function resumeText(): readonly string[] {
  return resumeFile.lines
}

export function projectsText(): readonly string[] {
  return projectEntries.flatMap((entry) => entry.lines)
}

type WalkResult =
  | { ok: true; node: FsNode; segments: string[] }
  | { ok: false; reason: 'missing' | 'not_directory' }

function isHomePath(path: string): boolean {
  return path === '~' || path.startsWith('~/')
}

// The prompt's home directory is this virtual root. An empty cwd is that root.
function walk(path: string, cwd: string): WalkResult {
  const absolute = isHomePath(path) || path.startsWith('/')
  let remainder = path
  if (isHomePath(remainder)) {
    remainder = remainder.slice(1)
  }

  const trailingSlash = remainder.endsWith('/')
  const segments = remainder.split('/').filter((segment) => segment !== '')
  const base = absolute ? [] : cwd.split('/').filter((segment) => segment !== '')
  let current: FsNode = root
  const parents: FsDirectory[] = []
  const canonical: string[] = []

  for (const segment of base) {
    if (current.kind !== 'directory') {
      return { ok: false, reason: 'not_directory' }
    }
    const child: FsNode | undefined = current.children.find(
      (entry) => entry.name === segment,
    )
    if (!child) {
      return { ok: false, reason: 'missing' }
    }
    parents.push(current)
    canonical.push(segment)
    current = child
  }

  for (const segment of segments) {
    if (segment === '.') {
      continue
    }

    if (segment === '..') {
      if (current.kind !== 'directory') {
        return { ok: false, reason: 'not_directory' }
      }
      const parent = parents.pop()
      canonical.pop()
      current = parent ?? root
      continue
    }

    if (current.kind !== 'directory') {
      return { ok: false, reason: 'not_directory' }
    }

    const child: FsNode | undefined = current.children.find(
      (entry) => entry.name === segment,
    )
    if (!child) {
      return { ok: false, reason: 'missing' }
    }

    parents.push(current)
    canonical.push(segment)
    current = child
  }

  if (trailingSlash && current.kind !== 'directory') {
    return { ok: false, reason: 'not_directory' }
  }

  return { ok: true, node: current, segments: canonical }
}

function lookup(path: string, cwd: string): LookupResult {
  const found = walk(path, cwd)
  if (!found.ok) {
    return found
  }
  return { ok: true, node: found.node }
}

export type DirectoryEntry = {
  name: string
  kind: 'file' | 'directory'
}

export type StoredFile =
  | { ok: true; lines: readonly string[] }
  | { ok: false; reason: 'missing' | 'not_directory' | 'directory' }

// storedFile reads the lines cat would print. A directory, a missing path,
// and a path that walks through a file are reported separately so a caller
// can print the same shell errors as the other file commands.
export function storedFile(path: string, cwd = ''): StoredFile {
  const found = lookup(path, cwd)
  if (!found.ok) {
    return found
  }
  if (found.node.kind === 'directory') {
    return { ok: false, reason: 'directory' }
  }
  return { ok: true, lines: found.node.lines }
}

export type InspectedPath =
  | { ok: true; kind: 'file'; lines: readonly string[] }
  | { ok: true; kind: 'directory'; entries: number }
  | { ok: false; reason: 'missing' | 'not_directory' }

// inspectPath reports a file's stored lines or a directory's direct entry
// count. A missing path and a path that walks through a file are reported
// separately so a caller can print the same shell errors as the other
// filesystem commands.
export function inspectPath(path: string, cwd = ''): InspectedPath {
  const found = lookup(path, cwd)
  if (!found.ok) {
    return found
  }
  if (found.node.kind === 'directory') {
    return {
      ok: true,
      kind: 'directory',
      entries: found.node.children.length,
    }
  }
  return { ok: true, kind: 'file', lines: found.node.lines }
}

export type ResolvedPath =
  | { ok: true; absolute: string }
  | { ok: false; reason: 'missing' | 'not_directory' }

function formatAbsolute(segments: readonly string[]): string {
  return segments.length === 0 ? '/' : `/${segments.join('/')}`
}

// resolveExistingPath walks the virtual filesystem and returns the canonical
// absolute path. The virtual root is /. . and .. are resolved, and a missing
// path or a walk through a file is reported the same way as the other
// filesystem commands.
export function resolveExistingPath(path: string, cwd = ''): ResolvedPath {
  const found = walk(path, cwd)
  if (!found.ok) {
    return found
  }
  return { ok: true, absolute: formatAbsolute(found.segments) }
}

// lexicalAbsolutePath joins path with cwd and collapses ., .., and repeated
// slashes without checking that any component exists. .. above the virtual
// root stays at /.
export function lexicalAbsolutePath(path: string, cwd = ''): string {
  const absolute = isHomePath(path) || path.startsWith('/')
  let remainder = path
  if (isHomePath(remainder)) {
    remainder = remainder.slice(1)
  }

  const stack = absolute
    ? []
    : cwd.split('/').filter((segment) => segment !== '')

  for (const segment of remainder.split('/')) {
    if (segment === '' || segment === '.') {
      continue
    }
    if (segment === '..') {
      stack.pop()
      continue
    }
    stack.push(segment)
  }

  return formatAbsolute(stack)
}

export type UsageChild = {
  name: string
  kind: 'file' | 'directory'
  size: number
  children: readonly UsageChild[]
}

export type UsageTree =
  | { ok: true; node: UsageChild }
  | { ok: false; reason: 'missing' | 'not_directory' }

// A file size is the character count wc -c prints, the same size ls -l shows.
// A directory size is the sum of the files under it.
function usageFromNode(node: FsNode): UsageChild {
  if (node.kind === 'file') {
    return {
      name: node.name,
      kind: 'file',
      size: countFile(node.lines).chars,
      children: [],
    }
  }

  const children = node.children.map(usageFromNode)
  return {
    name: node.name,
    kind: 'directory',
    size: children.reduce((total, child) => total + child.size, 0),
    children,
  }
}

// usageTree reports a file's character size or a directory tree whose size is
// the sum of the files under it. A missing path and a path that walks through
// a file are reported separately so a caller can print the same shell errors
// as the other filesystem commands.
export function usageTree(path: string, cwd = ''): UsageTree {
  const found = walk(path, cwd)
  if (!found.ok) {
    return found
  }
  return { ok: true, node: usageFromNode(found.node) }
}

export function readDirectory(
  path: string,
  cwd = '',
): readonly DirectoryEntry[] | null {
  const found = walk(path === '' ? '.' : path, cwd)
  if (!found.ok || found.node.kind !== 'directory') {
    return null
  }
  return found.node.children.map((entry) => ({
    name: entry.name,
    kind: entry.kind,
  }))
}

export function formatCwd(cwd: string): string {
  return cwd === '' ? '~' : `~/${cwd}`
}

function pathError(
  command:
    | 'ls'
    | 'cat'
    | 'cd'
    | 'tree'
    | 'wc'
    | 'head'
    | 'tail'
    | 'grep'
    | 'sort'
    | 'uniq'
    | 'nl'
    | 'rev'
    | 'tac'
    | 'cut'
    | 'fold'
    | 'paste'
    | 'find',
  path: string,
  reason: 'missing' | 'not_directory' | 'directory',
): string {
  if (reason === 'missing') {
    return `${command}: ${path}: No such file or directory`
  }
  if (reason === 'not_directory') {
    return `${command}: ${path}: Not a directory`
  }
  return `${command}: ${path}: Is a directory`
}

// ok is false when any line is a shell error. Callers that print a command on
// its own still show lines. A pipeline stops after a failed command.
export type CommandOutput = {
  ok: boolean
  lines: string[]
}

function commandOutput(lines: string[], ok = true): CommandOutput {
  return { ok, lines }
}

function listNames(directory: FsDirectory): string[] {
  return directory.children.map((entry) =>
    entry.kind === 'directory' ? `${entry.name}/` : entry.name,
  )
}

type LsRow = {
  marker: '-' | 'd'
  size: number
  name: string
}

// -l prints a type marker, a size, and a name. Every entry from one command
// shares one size column. A file's size is the character count wc -c prints.
// A directory's size is the number of entries it holds, and its name has no
// trailing slash. A file argument keeps the path as typed.
function entrySize(node: FsNode): number {
  if (node.kind === 'directory') {
    return node.children.length
  }
  return countFile(node.lines).chars
}

function formatLongRow(row: LsRow, width: number): string {
  return `${row.marker} ${String(row.size).padStart(width)} ${row.name}`
}

function parseLsArgs(
  args: readonly string[],
):
  | { ok: true; long: boolean; paths: string[] }
  | { ok: false; message: string } {
  let long = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'l') {
          long = true
        } else {
          return { ok: false, message: `ls: invalid option -- '${flag}'` }
        }
      }
      continue
    }

    paths.push(arg)
  }

  return { ok: true, long, paths }
}

function longRow(node: FsNode, name: string): LsRow {
  return {
    marker: node.kind === 'directory' ? 'd' : '-',
    size: entrySize(node),
    name,
  }
}

export function lsLines(args: readonly string[], cwd = ''): CommandOutput {
  const request = parseLsArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  const targets = request.paths.length === 0 ? ['.'] : request.paths
  const blocks: Array<
    | { kind: 'text'; lines: string[] }
    | { kind: 'rows'; header: string | null; rows: LsRow[] }
  > = []
  const rows: LsRow[] = []
  let ok = true

  for (const target of targets) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      blocks.push({
        kind: 'text',
        lines: [pathError('ls', target, found.reason)],
      })
      continue
    }

    if (!request.long) {
      if (found.node.kind === 'file') {
        blocks.push({ kind: 'text', lines: [target] })
        continue
      }
      const names = listNames(found.node)
      blocks.push({
        kind: 'text',
        lines: targets.length > 1 ? [`${target}:`, ...names] : names,
      })
      continue
    }

    if (found.node.kind === 'file') {
      const row = longRow(found.node, target)
      rows.push(row)
      blocks.push({ kind: 'rows', header: null, rows: [row] })
      continue
    }

    const listing = found.node.children.map((entry) =>
      longRow(entry, entry.name),
    )
    rows.push(...listing)
    blocks.push({
      kind: 'rows',
      header: targets.length > 1 ? `${target}:` : null,
      rows: listing,
    })
  }

  const width = rows.reduce(
    (widest, row) => Math.max(widest, String(row.size).length),
    1,
  )
  const lines: string[] = []
  for (const block of blocks) {
    if (lines.length > 0) {
      lines.push('')
    }
    if (block.kind === 'text') {
      lines.push(...block.lines)
      continue
    }
    if (block.header) {
      lines.push(block.header)
    }
    lines.push(...block.rows.map((row) => formatLongRow(row, width)))
  }
  return commandOutput(lines, ok)
}

export function catLines(args: readonly string[], cwd = ''): CommandOutput {
  if (args.length === 0) {
    return commandOutput(['cat: missing operand'], false)
  }

  const lines: string[] = []
  let ok = true
  for (const target of args) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('cat', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('cat', target, 'directory'))
      continue
    }
    lines.push(...found.node.lines)
  }
  return commandOutput(lines, ok)
}

export function pwdLines(cwd: string): string[] {
  return [formatCwd(cwd)]
}

type WcCounts = {
  lines: number
  words: number
  chars: number
}

type WcFields = {
  lines: boolean
  words: boolean
  chars: boolean
}

// A stored line is one text line. Its newline counts as a character, so the
// line count matches the lines cat prints.
function countFile(lines: readonly string[]): WcCounts {
  let words = 0
  let chars = 0
  for (const line of lines) {
    words += line.split(/\s+/).filter((word) => word !== '').length
    chars += line.length + 1
  }
  return { lines: lines.length, words, chars }
}

function parseWcArgs(
  args: readonly string[],
):
  | { ok: true; fields: WcFields; paths: string[] }
  | { ok: false; message: string } {
  let lines = false
  let words = false
  let chars = false
  let sawFlag = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'l') {
          lines = true
        } else if (flag === 'w') {
          words = true
        } else if (flag === 'c') {
          chars = true
        } else {
          return { ok: false, message: `wc: invalid option -- '${flag}'` }
        }
      }
      sawFlag = true
      continue
    }

    paths.push(arg)
  }

  return {
    ok: true,
    fields: sawFlag
      ? { lines, words, chars }
      : { lines: true, words: true, chars: true },
    paths,
  }
}

function wcWidth(values: readonly number[]): number {
  return values.reduce(
    (width, value) => Math.max(width, String(value).length),
    1,
  )
}

function shownCounts(counts: WcCounts, fields: WcFields): number[] {
  const shown: number[] = []
  if (fields.lines) {
    shown.push(counts.lines)
  }
  if (fields.words) {
    shown.push(counts.words)
  }
  if (fields.chars) {
    shown.push(counts.chars)
  }
  return shown
}

function formatWc(
  counts: WcCounts,
  fields: WcFields,
  label: string,
  width: number,
): string {
  const columns = shownCounts(counts, fields).map((value) =>
    String(value).padStart(width),
  )
  if (label === '') {
    return columns.join(' ')
  }
  return `${columns.join(' ')} ${label}`
}

export function wcLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseWcArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['wc: missing operand'], false)
    }
    const counts = countFile(input)
    const width = wcWidth(shownCounts(counts, request.fields))
    return commandOutput([formatWc(counts, request.fields, '', width)])
  }

  const rows: Array<
    | { kind: 'error'; line: string }
    | { kind: 'count'; counts: WcCounts; label: string }
  > = []
  const total: WcCounts = { lines: 0, words: 0, chars: 0 }
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      rows.push({ kind: 'error', line: pathError('wc', target, found.reason) })
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      rows.push({
        kind: 'error',
        line: pathError('wc', target, 'directory'),
      })
      continue
    }

    const counts = countFile(found.node.lines)
    rows.push({ kind: 'count', counts, label: target })
    total.lines += counts.lines
    total.words += counts.words
    total.chars += counts.chars
  }

  const counted = rows.flatMap((row) =>
    row.kind === 'count' ? [row.counts] : [],
  )
  if (request.paths.length > 1) {
    counted.push(total)
  }
  const width = wcWidth(
    counted.flatMap((counts) => shownCounts(counts, request.fields)),
  )

  const lines = rows.map((row) =>
    row.kind === 'error'
      ? row.line
      : formatWc(row.counts, request.fields, row.label, width),
  )
  if (request.paths.length > 1) {
    lines.push(formatWc(total, request.fields, 'total', width))
  }
  return commandOutput(lines, ok)
}

// Each stored line is one line cat would print. head and tail count those lines.
const defaultLineCount = 10

function parsePositiveLineCount(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null
  }
  const count = Number(value)
  if (!Number.isSafeInteger(count) || count < 1) {
    return null
  }
  return count
}

function parseSliceArgs(
  command: 'head' | 'tail',
  args: readonly string[],
):
  | { ok: true; count: number; paths: string[] }
  | { ok: false; message: string } {
  let count = defaultLineCount
  let optionsDone = false
  const paths: string[] = []

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (
      !optionsDone &&
      (arg === '-n' || (arg.startsWith('-n') && arg.length > 2))
    ) {
      const inline = arg === '-n' ? undefined : arg.slice(2)
      const value = inline ?? args[index + 1]
      if (value === undefined) {
        return {
          ok: false,
          message: `${command}: option requires an argument -- 'n'`,
        }
      }
      if (inline === undefined) {
        index += 1
      }
      const parsed = parsePositiveLineCount(value)
      if (parsed === null) {
        return {
          ok: false,
          message: `${command}: invalid number of lines: '${value}'`,
        }
      }
      count = parsed
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      return {
        ok: false,
        message: `${command}: invalid option -- '${arg[1] ?? ''}'`,
      }
    }

    paths.push(arg)
  }

  return { ok: true, count, paths }
}

function takeLines(
  lines: readonly string[],
  count: number,
  from: 'start' | 'end',
): string[] {
  if (from === 'start') {
    return lines.slice(0, count)
  }
  return lines.slice(Math.max(0, lines.length - count))
}

function sliceLines(
  command: 'head' | 'tail',
  args: readonly string[],
  cwd: string,
  input: readonly string[] | null,
): CommandOutput {
  const request = parseSliceArgs(command, args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  const from = command === 'head' ? 'start' : 'end'
  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput([`${command}: missing operand`], false)
    }
    return commandOutput(takeLines(input, request.count, from))
  }

  const blocks: string[][] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      blocks.push([pathError(command, target, found.reason)])
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      blocks.push([pathError(command, target, 'directory')])
      continue
    }

    const body = takeLines(found.node.lines, request.count, from)
    blocks.push(
      request.paths.length > 1 ? [`==> ${target} <==`, ...body] : [...body],
    )
  }

  const lines: string[] = []
  for (const block of blocks) {
    if (lines.length > 0) {
      lines.push('')
    }
    lines.push(...block)
  }
  return commandOutput(lines, ok)
}

export function headLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  return sliceLines('head', args, cwd, input)
}

export function tailLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  return sliceLines('tail', args, cwd, input)
}

// A match is a substring of one stored line, the same lines cat would print.
const grepUsage = 'usage: grep [-in] pattern file...'

function parseGrepArgs(
  args: readonly string[],
):
  | {
      ok: true
      ignoreCase: boolean
      lineNumbers: boolean
      pattern: string
      paths: string[]
    }
  | { ok: false; message: string } {
  let ignoreCase = false
  let lineNumbers = false
  let optionsDone = false
  let pattern: string | undefined
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'i') {
          ignoreCase = true
        } else if (flag === 'n') {
          lineNumbers = true
        } else {
          return { ok: false, message: `grep: invalid option -- '${flag}'` }
        }
      }
      continue
    }

    if (pattern === undefined) {
      pattern = arg
      continue
    }

    paths.push(arg)
  }

  if (pattern === undefined) {
    return { ok: false, message: grepUsage }
  }

  return { ok: true, ignoreCase, lineNumbers, pattern, paths }
}

function lineMatches(
  line: string,
  pattern: string,
  ignoreCase: boolean,
): boolean {
  if (!ignoreCase) {
    return line.includes(pattern)
  }
  return line.toLowerCase().includes(pattern.toLowerCase())
}

function formatGrepMatch(
  line: string,
  index: number,
  path: string,
  showPath: boolean,
  lineNumbers: boolean,
): string {
  const parts: string[] = []
  if (showPath) {
    parts.push(path)
  }
  if (lineNumbers) {
    parts.push(String(index + 1))
  }
  if (parts.length === 0) {
    return line
  }
  return `${parts.join(':')}:${line}`
}

function grepBody(
  lines: readonly string[],
  pattern: string,
  ignoreCase: boolean,
  lineNumbers: boolean,
  path: string,
  showPath: boolean,
): string[] {
  const matches: string[] = []
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    if (!lineMatches(line, pattern, ignoreCase)) {
      continue
    }
    matches.push(formatGrepMatch(line, index, path, showPath, lineNumbers))
  }
  return matches
}

export function grepLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseGrepArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['grep: missing operand'], false)
    }
    return commandOutput(
      grepBody(
        input,
        request.pattern,
        request.ignoreCase,
        request.lineNumbers,
        '',
        false,
      ),
    )
  }

  const showPath = request.paths.length > 1
  const lines: string[] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('grep', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('grep', target, 'directory'))
      continue
    }

    lines.push(
      ...grepBody(
        found.node.lines,
        request.pattern,
        request.ignoreCase,
        request.lineNumbers,
        target,
        showPath,
      ),
    )
  }

  return commandOutput(lines, ok)
}

// sort concatenates the stored lines cat would print, then orders them by
// JavaScript's UTF-16 code-unit comparison. For this ASCII text that is byte
// order. -r reverses the comparison. -u drops a line equal to the one before
// it after sorting. A bad path prints an error and contributes no lines.
function parseSortArgs(
  args: readonly string[],
):
  | { ok: true; reverse: boolean; unique: boolean; paths: string[] }
  | { ok: false; message: string } {
  let reverse = false
  let unique = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'r') {
          reverse = true
        } else if (flag === 'u') {
          unique = true
        } else {
          return { ok: false, message: `sort: invalid option -- '${flag}'` }
        }
      }
      continue
    }

    paths.push(arg)
  }

  return { ok: true, reverse, unique, paths }
}

function compareSortedLines(
  left: string,
  right: string,
  reverse: boolean,
): number {
  if (left === right) {
    return 0
  }
  const less = left < right
  if (reverse) {
    return less ? 1 : -1
  }
  return less ? -1 : 1
}

function uniqueSorted(lines: readonly string[]): string[] {
  const unique: string[] = []
  for (const line of lines) {
    if (unique.at(-1) === line) {
      continue
    }
    unique.push(line)
  }
  return unique
}

function orderLines(
  lines: readonly string[],
  reverse: boolean,
  unique: boolean,
): string[] {
  const ordered = [...lines].sort((left, right) =>
    compareSortedLines(left, right, reverse),
  )
  return unique ? uniqueSorted(ordered) : ordered
}

export function sortLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseSortArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['sort: missing operand'], false)
    }
    return commandOutput(orderLines(input, request.reverse, request.unique))
  }

  const errors: string[] = []
  const body: string[] = []

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      errors.push(pathError('sort', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      errors.push(pathError('sort', target, 'directory'))
      continue
    }
    body.push(...found.node.lines)
  }

  return commandOutput(
    [...errors, ...orderLines(body, request.reverse, request.unique)],
    errors.length === 0,
  )
}

// uniq prints the stored lines cat would print, collapsing each run of
// adjacent identical lines into one. A line that matches only a non-adjacent
// line stays. -c prefixes the run count, right-aligned in seven columns, then
// a space, the same layout as Unix uniq -c (printf "%7d %s"). A longer count
// widens that field. A bad path prints an error and prints no lines.
const uniqCountWidth = 7

export function collapseAdjacentLines(
  lines: readonly string[],
  counts = false,
): string[] {
  const collapsed: string[] = []
  let current: string | undefined
  let run = 0

  const emit = (): void => {
    if (current === undefined) {
      return
    }
    if (counts) {
      collapsed.push(`${String(run).padStart(uniqCountWidth)} ${current}`)
      return
    }
    collapsed.push(current)
  }

  for (const line of lines) {
    if (current === line) {
      run += 1
      continue
    }
    emit()
    current = line
    run = 1
  }
  emit()
  return collapsed
}

function parseUniqArgs(
  args: readonly string[],
):
  | { ok: true; counts: boolean; path: string | null }
  | { ok: false; message: string } {
  let counts = false
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'c') {
          counts = true
        } else {
          return { ok: false, message: `uniq: invalid option -- '${flag}'` }
        }
      }
      continue
    }

    paths.push(arg)
  }

  if (paths.length > 1) {
    return { ok: false, message: 'uniq: too many arguments' }
  }

  return { ok: true, counts, path: paths[0] ?? null }
}

export function uniqLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseUniqArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.path === null) {
    if (input === null) {
      return commandOutput(['uniq: missing operand'], false)
    }
    return commandOutput(collapseAdjacentLines(input, request.counts))
  }

  const found = lookup(request.path, cwd)
  if (!found.ok) {
    return commandOutput([pathError('uniq', request.path, found.reason)], false)
  }
  if (found.node.kind === 'directory') {
    return commandOutput(
      [pathError('uniq', request.path, 'directory')],
      false,
    )
  }

  return commandOutput(collapseAdjacentLines(found.node.lines, request.counts))
}

// nl numbers the stored lines cat would print. The number is right-aligned in
// six columns, then a tab, then the line, the same layout as cat -n. A longer
// number widens that field. Blank lines are numbered. Several files share one
// sequence. A missing path or a directory is an error in that place and does
// not take a number. With no path, a pipeline's printed lines are numbered.
export const nlNumberWidth = 6

export function numberLines(
  lines: readonly string[],
  start = 1,
): string[] {
  return lines.map((line, index) => {
    const number = String(start + index).padStart(nlNumberWidth)
    return `${number}\t${line}`
  })
}

function parseNlArgs(
  args: readonly string[],
): { ok: true; paths: string[] } | { ok: false; message: string } {
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      const flag = arg[1] ?? ''
      return { ok: false, message: `nl: invalid option -- '${flag}'` }
    }

    paths.push(arg)
  }

  return { ok: true, paths }
}

export function nlLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseNlArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['nl: missing operand'], false)
    }
    return commandOutput(numberLines(input))
  }

  const lines: string[] = []
  let ok = true
  let next = 1

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('nl', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('nl', target, 'directory'))
      continue
    }
    lines.push(...numberLines(found.node.lines, next))
    next += found.node.lines.length
  }

  return commandOutput(lines, ok)
}

// rev reverses the characters of each stored line cat would print. The order
// of the lines stays the same. Several files are printed in that order. A
// missing path or a directory is an error in that place. With no path, a
// pipeline's printed lines are reversed.
export function reverseLines(lines: readonly string[]): string[] {
  return lines.map((line) => [...line].reverse().join(''))
}

function parseRevArgs(
  args: readonly string[],
): { ok: true; paths: string[] } | { ok: false; message: string } {
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      const flag = arg[1] ?? ''
      return { ok: false, message: `rev: invalid option -- '${flag}'` }
    }

    paths.push(arg)
  }

  return { ok: true, paths }
}

export function revLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseRevArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['rev: missing operand'], false)
    }
    return commandOutput(reverseLines(input))
  }

  const lines: string[] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('rev', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('rev', target, 'directory'))
      continue
    }
    lines.push(...reverseLines(found.node.lines))
  }

  return commandOutput(lines, ok)
}

// tac prints the stored lines cat would print, last line first. The characters
// of each line stay the same. Several files are printed in that order, each
// one reversed on its own. A missing path or a directory is an error in that
// place. With no path, a pipeline's printed lines are reversed.
export function reverseLineOrder(lines: readonly string[]): string[] {
  return [...lines].reverse()
}

function parseTacArgs(
  args: readonly string[],
): { ok: true; paths: string[] } | { ok: false; message: string } {
  let optionsDone = false
  const paths: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      const flag = arg[1] ?? ''
      return { ok: false, message: `tac: invalid option -- '${flag}'` }
    }

    paths.push(arg)
  }

  return { ok: true, paths }
}

export function tacLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseTacArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['tac: missing operand'], false)
    }
    return commandOutput(reverseLineOrder(input))
  }

  const lines: string[] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('tac', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('tac', target, 'directory'))
      continue
    }
    lines.push(...reverseLineOrder(found.node.lines))
  }

  return commandOutput(lines, ok)
}

// cut selects characters (-c) or fields (-f) from each stored line cat would
// print. LIST is 1-based: N, N-M, N-, or -M, joined by commas. Overlaps are
// written once, from left to right. -d is one character and the default is a
// tab; it applies only to fields. A line that does not contain the delimiter
// is printed whole, and -s skips that line. A missing path or a directory is
// an error in that place. With no path, a pipeline's printed lines are cut.
export type CutSpan = {
  start: number
  end: number | null
}

export function parseCutList(
  list: string,
): { ok: true; spans: CutSpan[] } | { ok: false; token: string } {
  if (list === '') {
    return { ok: false, token: list }
  }

  const spans: CutSpan[] = []
  for (const part of list.split(',')) {
    if (part === '') {
      return { ok: false, token: list }
    }
    const span = parseCutSpan(part)
    if (span === null) {
      return { ok: false, token: part }
    }
    spans.push(span)
  }
  return { ok: true, spans }
}

function parseCutIndex(text: string): number | null {
  if (!/^\d+$/.test(text)) {
    return null
  }
  const value = Number(text)
  if (!Number.isSafeInteger(value) || value < 1) {
    return null
  }
  return value
}

// -M is 1 through M. N- runs through the end. N-M is inclusive, and M < N is
// a decreasing range. 0 and a non-integer are rejected.
function parseCutSpan(part: string): CutSpan | null {
  const closed = /^(\d+)-(\d+)$/.exec(part)
  if (closed) {
    const start = parseCutIndex(closed[1] ?? '')
    const end = parseCutIndex(closed[2] ?? '')
    if (start === null || end === null || start > end) {
      return null
    }
    return { start, end }
  }

  const openEnd = /^(\d+)-$/.exec(part)
  if (openEnd) {
    const start = parseCutIndex(openEnd[1] ?? '')
    if (start === null) {
      return null
    }
    return { start, end: null }
  }

  const openStart = /^-(\d+)$/.exec(part)
  if (openStart) {
    const end = parseCutIndex(openStart[1] ?? '')
    if (end === null) {
      return null
    }
    return { start: 1, end }
  }

  const single = /^(\d+)$/.exec(part)
  if (single) {
    const index = parseCutIndex(single[1] ?? '')
    if (index === null) {
      return null
    }
    return { start: index, end: index }
  }

  return null
}

function indexesIn(length: number, spans: readonly CutSpan[]): number[] {
  const chosen: boolean[] = []
  for (const span of spans) {
    if (span.start > length) {
      continue
    }
    const last = span.end === null ? length : Math.min(span.end, length)
    for (let index = span.start; index <= last; index += 1) {
      chosen[index] = true
    }
  }

  const indexes: number[] = []
  for (let index = 1; index <= length; index += 1) {
    if (chosen[index]) {
      indexes.push(index)
    }
  }
  return indexes
}

export function cutCharacters(line: string, spans: readonly CutSpan[]): string {
  const chars = [...line]
  return indexesIn(chars.length, spans)
    .map((index) => chars[index - 1] ?? '')
    .join('')
}

function splitFields(line: string, delimiter: string): string[] {
  if (delimiter === '') {
    return [line]
  }
  const fields: string[] = []
  let start = 0
  let found = line.indexOf(delimiter)
  while (found !== -1) {
    fields.push(line.slice(start, found))
    start = found + delimiter.length
    found = line.indexOf(delimiter, start)
  }
  fields.push(line.slice(start))
  return fields
}

export function cutFields(
  line: string,
  spans: readonly CutSpan[],
  delimiter: string,
  suppress = false,
): string | null {
  if (!line.includes(delimiter)) {
    return suppress ? null : line
  }
  const fields = splitFields(line, delimiter)
  return indexesIn(fields.length, spans)
    .map((index) => fields[index - 1] ?? '')
    .join(delimiter)
}

function parseCutArgs(
  args: readonly string[],
):
  | {
      ok: true
      mode: 'characters' | 'fields'
      spans: CutSpan[]
      delimiter: string
      suppress: boolean
      paths: string[]
    }
  | { ok: false; message: string } {
  let mode: 'characters' | 'fields' | null = null
  let list: string | null = null
  let delimiter: string | null = null
  let suppress = false
  let optionsDone = false
  const paths: string[] = []

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      let cursor = 1
      while (cursor < arg.length) {
        const flag = arg[cursor] ?? ''
        if (flag === 's') {
          suppress = true
          cursor += 1
          continue
        }

        if (flag !== 'c' && flag !== 'f' && flag !== 'd') {
          return { ok: false, message: `cut: invalid option -- '${flag}'` }
        }

        const inline = arg.slice(cursor + 1)
        let value: string
        if (inline !== '') {
          value = inline
          cursor = arg.length
        } else {
          const next = args[index + 1]
          if (next === undefined) {
            return {
              ok: false,
              message: `cut: option requires an argument -- '${flag}'`,
            }
          }
          value = next
          index += 1
          cursor = arg.length
        }

        if (flag === 'd') {
          if ([...value].length !== 1) {
            return {
              ok: false,
              message: 'cut: delimiter must be a single character',
            }
          }
          delimiter = value
          continue
        }

        const nextMode = flag === 'c' ? 'characters' : 'fields'
        if (mode !== null && mode !== nextMode) {
          return { ok: false, message: 'cut: only one list may be specified' }
        }
        mode = nextMode
        list = value
      }
      continue
    }

    paths.push(arg)
  }

  if (delimiter !== null && mode !== 'fields') {
    return {
      ok: false,
      message: 'cut: delimiter may only be used with fields',
    }
  }
  if (suppress && mode !== 'fields') {
    return { ok: false, message: 'cut: -s may only be used with fields' }
  }
  if (mode === null || list === null) {
    return {
      ok: false,
      message: 'cut: you must specify a list of characters or fields',
    }
  }

  const parsed = parseCutList(list)
  if (!parsed.ok) {
    return { ok: false, message: `cut: invalid range: '${parsed.token}'` }
  }

  return {
    ok: true,
    mode,
    spans: parsed.spans,
    delimiter: delimiter ?? '\t',
    suppress,
    paths,
  }
}

function cutText(
  lines: readonly string[],
  mode: 'characters' | 'fields',
  spans: readonly CutSpan[],
  delimiter: string,
  suppress: boolean,
): string[] {
  if (mode === 'characters') {
    return lines.map((line) => cutCharacters(line, spans))
  }

  const cut: string[] = []
  for (const line of lines) {
    const fields = cutFields(line, spans, delimiter, suppress)
    if (fields !== null) {
      cut.push(fields)
    }
  }
  return cut
}

export function cutLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseCutArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['cut: missing operand'], false)
    }
    return commandOutput(
      cutText(
        input,
        request.mode,
        request.spans,
        request.delimiter,
        request.suppress,
      ),
    )
  }

  const lines: string[] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('cut', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('cut', target, 'directory'))
      continue
    }
    lines.push(
      ...cutText(
        found.node.lines,
        request.mode,
        request.spans,
        request.delimiter,
        request.suppress,
      ),
    )
  }

  return commandOutput(lines, ok)
}

// fold wraps each stored line cat would print so it fits in WIDTH columns.
// The default width is 80. A tab advances to the next multiple of 8, a
// backspace moves one column left, and a carriage return returns to column 0.
// -s breaks after the last blank (space or tab) that fits, keeping that blank
// at the end of the wrapped segment, and falls back to a hard break when the
// segment has no blank. A character that does not fit is still written when
// it is the first one on the line. Several files are printed in order. A
// missing path or a directory is an error in that place. With no path, a
// pipeline's printed lines are folded.
export const DEFAULT_FOLD_WIDTH = 80
const FOLD_TAB_STOP = 8

function foldCharColumns(char: string, column: number): number {
  if (char === '\t') {
    return FOLD_TAB_STOP - (column % FOLD_TAB_STOP)
  }
  if (char === '\b') {
    return column > 0 ? -1 : 0
  }
  if (char === '\r') {
    return -column
  }
  return 1
}

function foldBlank(char: string): boolean {
  return char === ' ' || char === '\t'
}

export function foldLine(
  line: string,
  width: number,
  spaces = false,
): string[] {
  const chars = [...line]
  if (chars.length === 0) {
    return ['']
  }

  const segments: string[] = []
  let start = 0

  while (start < chars.length) {
    let column = 0
    let lastBlank = -1
    let end = start

    while (end < chars.length) {
      const char = chars[end] ?? ''
      const next = column + foldCharColumns(char, column)
      if (next > width && end > start) {
        break
      }
      column = next < 0 ? 0 : next
      if (foldBlank(char)) {
        lastBlank = end
      }
      end += 1
    }

    if (end === chars.length) {
      segments.push(chars.slice(start).join(''))
      break
    }

    if (spaces && lastBlank >= start) {
      segments.push(chars.slice(start, lastBlank + 1).join(''))
      start = lastBlank + 1
      continue
    }

    segments.push(chars.slice(start, end).join(''))
    start = end
  }

  return segments
}

function foldText(
  lines: readonly string[],
  width: number,
  spaces: boolean,
): string[] {
  return lines.flatMap((line) => foldLine(line, width, spaces))
}

function parseFoldWidth(
  value: string,
): { ok: true; width: number } | { ok: false; message: string } {
  if (!/^\d+$/.test(value)) {
    return {
      ok: false,
      message: `fold: invalid number of columns: '${value}'`,
    }
  }
  const width = Number(value)
  if (!Number.isSafeInteger(width) || width < 1) {
    return {
      ok: false,
      message: `fold: invalid number of columns: '${value}'`,
    }
  }
  return { ok: true, width }
}

function parseFoldArgs(
  args: readonly string[],
):
  | { ok: true; width: number; spaces: boolean; paths: string[] }
  | { ok: false; message: string } {
  let width = DEFAULT_FOLD_WIDTH
  let spaces = false
  let optionsDone = false
  const paths: string[] = []

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      let cursor = 1
      while (cursor < arg.length) {
        const flag = arg[cursor] ?? ''
        if (flag === 's') {
          spaces = true
          cursor += 1
          continue
        }
        if (flag !== 'w') {
          return { ok: false, message: `fold: invalid option -- '${flag}'` }
        }

        const inline = arg.slice(cursor + 1)
        let value: string
        if (inline !== '') {
          value = inline
          cursor = arg.length
        } else {
          const next = args[index + 1]
          if (next === undefined) {
            return {
              ok: false,
              message: "fold: option requires an argument -- 'w'",
            }
          }
          value = next
          index += 1
          cursor = arg.length
        }

        const parsed = parseFoldWidth(value)
        if (!parsed.ok) {
          return parsed
        }
        width = parsed.width
      }
      continue
    }

    paths.push(arg)
  }

  return { ok: true, width, spaces, paths }
}

export function foldLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseFoldArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['fold: missing operand'], false)
    }
    return commandOutput(foldText(input, request.width, request.spaces))
  }

  const lines: string[] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('fold', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('fold', target, 'directory'))
      continue
    }
    lines.push(...foldText(found.node.lines, request.width, request.spaces))
  }

  return commandOutput(lines, ok)
}

// paste merges corresponding lines of files, joined by a delimiter list that
// cycles between columns. The default delimiter is a tab. -s joins every line
// of each file into one line, cycling the same list between those lines. An
// empty list joins with no separator. A shorter file contributes an empty
// string for the remaining rows. Several files are merged together. A missing
// path or a directory is an error in that place, and the files that could be
// read are still merged. With no path, a pipeline's printed lines are one
// stream: default mode prints those lines, and -s joins them.
export const DEFAULT_PASTE_DELIMITERS = ['\t'] as const

function joinPasteParts(
  parts: readonly string[],
  delimiters: readonly string[],
): string {
  if (parts.length === 0) {
    return ''
  }

  let joined = parts[0] ?? ''
  for (let index = 1; index < parts.length; index += 1) {
    const delimiter =
      delimiters.length === 0
        ? ''
        : (delimiters[(index - 1) % delimiters.length] ?? '')
    joined += `${delimiter}${parts[index] ?? ''}`
  }
  return joined
}

export function pasteColumns(
  columns: readonly (readonly string[])[],
  delimiters: readonly string[] = DEFAULT_PASTE_DELIMITERS,
): string[] {
  if (columns.length === 0) {
    return []
  }

  const height = columns.reduce(
    (longest, column) => Math.max(longest, column.length),
    0,
  )
  const lines: string[] = []
  for (let row = 0; row < height; row += 1) {
    lines.push(
      joinPasteParts(
        columns.map((column) => column[row] ?? ''),
        delimiters,
      ),
    )
  }
  return lines
}

export function pasteSerial(
  lines: readonly string[],
  delimiters: readonly string[] = DEFAULT_PASTE_DELIMITERS,
): string[] {
  if (lines.length === 0) {
    return []
  }
  return [joinPasteParts(lines, delimiters)]
}

function parsePasteArgs(
  args: readonly string[],
):
  | {
      ok: true
      serial: boolean
      delimiters: string[]
      paths: string[]
    }
  | { ok: false; message: string } {
  let serial = false
  let delimiters: string[] = [...DEFAULT_PASTE_DELIMITERS]
  let optionsDone = false
  const paths: string[] = []

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      let cursor = 1
      while (cursor < arg.length) {
        const flag = arg[cursor] ?? ''
        if (flag === 's') {
          serial = true
          cursor += 1
          continue
        }
        if (flag !== 'd') {
          return { ok: false, message: `paste: invalid option -- '${flag}'` }
        }

        const inline = arg.slice(cursor + 1)
        let value: string
        if (inline !== '') {
          value = inline
          cursor = arg.length
        } else {
          const next = args[index + 1]
          if (next === undefined) {
            return {
              ok: false,
              message: "paste: option requires an argument -- 'd'",
            }
          }
          value = next
          index += 1
          cursor = arg.length
        }

        delimiters = [...value]
      }
      continue
    }

    paths.push(arg)
  }

  return { ok: true, serial, delimiters, paths }
}

function pasteFiles(
  files: readonly (readonly string[])[],
  serial: boolean,
  delimiters: readonly string[],
): string[] {
  if (serial) {
    return files.flatMap((lines) => pasteSerial(lines, delimiters))
  }
  return pasteColumns(files, delimiters)
}

export function pasteLines(
  args: readonly string[],
  cwd = '',
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parsePasteArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  if (request.paths.length === 0) {
    if (input === null) {
      return commandOutput(['paste: missing operand'], false)
    }
    if (request.serial) {
      return commandOutput(pasteSerial(input, request.delimiters))
    }
    return commandOutput([...input])
  }

  const lines: string[] = []
  const files: (readonly string[])[] = []
  let ok = true

  for (const target of request.paths) {
    const found = lookup(target, cwd)
    if (!found.ok) {
      ok = false
      lines.push(pathError('paste', target, found.reason))
      continue
    }
    if (found.node.kind === 'directory') {
      ok = false
      lines.push(pathError('paste', target, 'directory'))
      continue
    }
    files.push(found.node.lines)
  }

  lines.push(...pasteFiles(files, request.serial, request.delimiters))
  return commandOutput(lines, ok)
}

// tr translates, deletes, or squeezes characters in each piped line. It takes
// no file argument. SET1 and SET2 are literal characters and ascending ranges
// such as a-z. A shorter SET2 repeats its last character. A reversed range is
// an error. With no pipe, a missing set, an extra operand, or an unknown flag,
// the command prints a shell error.
export function parseTrSet(
  set: string,
): { ok: true; chars: string[] } | { ok: false; range: string } {
  const chars = [...set]
  const expanded: string[] = []
  let index = 0

  while (index < chars.length) {
    const start = chars[index] ?? ''
    const dash = chars[index + 1]
    const end = chars[index + 2]
    if (dash === '-' && end !== undefined) {
      const from = start.codePointAt(0) ?? 0
      const to = end.codePointAt(0) ?? 0
      if (from > to) {
        return { ok: false, range: `${start}-${end}` }
      }
      for (let code = from; code <= to; code += 1) {
        expanded.push(String.fromCodePoint(code))
      }
      index += 3
      continue
    }
    expanded.push(start)
    index += 1
  }

  return { ok: true, chars: expanded }
}

function translationMap(
  from: readonly string[],
  to: readonly string[],
): Map<string, string> {
  const mapped = new Map<string, string>()
  const last = to[to.length - 1] ?? ''
  for (let index = 0; index < from.length; index += 1) {
    mapped.set(from[index] ?? '', to[index] ?? last)
  }
  return mapped
}

export function translateChars(
  line: string,
  from: readonly string[],
  to: readonly string[],
): string {
  const mapped = translationMap(from, to)
  return [...line].map((char) => mapped.get(char) ?? char).join('')
}

export function deleteChars(line: string, set: readonly string[]): string {
  const drop = new Set(set)
  return [...line].filter((char) => !drop.has(char)).join('')
}

export function squeezeChars(line: string, set: readonly string[]): string {
  const squeeze = new Set(set)
  const kept: string[] = []
  let previous: string | null = null
  for (const char of [...line]) {
    if (char === previous && squeeze.has(char)) {
      previous = char
      continue
    }
    kept.push(char)
    previous = char
  }
  return kept.join('')
}

type TrRequest =
  | { ok: true; mode: 'translate'; from: string[]; to: string[] }
  | { ok: true; mode: 'delete' | 'squeeze'; set: string[] }
  | { ok: false; message: string }

function parseTrArgs(args: readonly string[]): TrRequest {
  let remove = false
  let squeeze = false
  let optionsDone = false
  const operands: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'd') {
          remove = true
        } else if (flag === 's') {
          squeeze = true
        } else {
          return { ok: false, message: `tr: invalid option -- '${flag}'` }
        }
      }
      continue
    }

    operands.push(arg)
  }

  if (remove && squeeze) {
    return { ok: false, message: 'tr: cannot combine -d and -s' }
  }

  if (remove || squeeze) {
    if (operands.length === 0) {
      return { ok: false, message: 'tr: missing operand' }
    }
    if (operands.length > 1) {
      return { ok: false, message: `tr: extra operand '${operands[1]}'` }
    }
    const parsed = parseTrSet(operands[0] ?? '')
    if (!parsed.ok) {
      return { ok: false, message: `tr: invalid range: '${parsed.range}'` }
    }
    return {
      ok: true,
      mode: remove ? 'delete' : 'squeeze',
      set: parsed.chars,
    }
  }

  if (operands.length === 0 || operands.length === 1) {
    return { ok: false, message: 'tr: missing operand' }
  }
  if (operands.length > 2) {
    return { ok: false, message: `tr: extra operand '${operands[2]}'` }
  }

  const from = parseTrSet(operands[0] ?? '')
  if (!from.ok) {
    return { ok: false, message: `tr: invalid range: '${from.range}'` }
  }
  const to = parseTrSet(operands[1] ?? '')
  if (!to.ok) {
    return { ok: false, message: `tr: invalid range: '${to.range}'` }
  }
  if (to.chars.length === 0) {
    return { ok: false, message: 'tr: missing operand' }
  }

  return { ok: true, mode: 'translate', from: from.chars, to: to.chars }
}

function trText(
  lines: readonly string[],
  request: TrRequest & { ok: true },
): string[] {
  if (request.mode === 'translate') {
    return lines.map((line) => translateChars(line, request.from, request.to))
  }
  if (request.mode === 'delete') {
    return lines.map((line) => deleteChars(line, request.set))
  }
  return lines.map((line) => squeezeChars(line, request.set))
}

export function trLines(
  args: readonly string[],
  input: readonly string[] | null = null,
): CommandOutput {
  const request = parseTrArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }
  if (input === null) {
    return commandOutput(['tr: missing input'], false)
  }
  return commandOutput(trText(input, request))
}

function countNodes(directory: FsDirectory): {
  directories: number
  files: number
} {
  let directories = 0
  let files = 0
  for (const child of directory.children) {
    if (child.kind === 'file') {
      files += 1
      continue
    }
    directories += 1
    const nested = countNodes(child)
    directories += nested.directories
    files += nested.files
  }
  return { directories, files }
}

function treeBody(directory: FsDirectory, prefix: string): string[] {
  const lines: string[] = []
  const children = directory.children
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]
    const last = index === children.length - 1
    lines.push(`${prefix}${last ? '└── ' : '├── '}${child.name}`)
    if (child.kind === 'directory') {
      lines.push(...treeBody(child, `${prefix}${last ? '    ' : '│   '}`))
    }
  }
  return lines
}

function countPhrase(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

export function treeLines(args: readonly string[], cwd = ''): CommandOutput {
  if (args.length > 1) {
    return commandOutput(['tree: too many arguments'], false)
  }

  const target = args.length === 0 ? '.' : args[0]
  const found = lookup(target, cwd)
  if (!found.ok) {
    return commandOutput([pathError('tree', target, found.reason)], false)
  }
  if (found.node.kind !== 'directory') {
    return commandOutput([pathError('tree', target, 'not_directory')], false)
  }

  const counts = countNodes(found.node)
  const label = args.length === 0 ? '.' : target
  return commandOutput([
    label,
    ...treeBody(found.node, ''),
    '',
    `${countPhrase(counts.directories, 'directory', 'directories')}, ${countPhrase(counts.files, 'file', 'files')}`,
  ])
}

// find prints the start path, then every descendant, depth-first. Children are
// visited in name order, so the listing stays stable. The printed path keeps
// the argument as typed, or "." when it is omitted. -name matches the base
// name: * is any sequence and ? is one character. -type keeps files or
// directories. Both filters apply together.
const findUsage = 'usage: find [path] [-name pattern] [-type f|d]'

type FindType = 'f' | 'd'

function parseFindArgs(
  args: readonly string[],
):
  | { ok: true; path: string; name: string | null; type: FindType | null }
  | { ok: false; message: string } {
  let path: string | undefined
  let name: string | null = null
  let type: FindType | null = null
  let optionsDone = false

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && (arg === '-name' || arg === '-type')) {
      const value = args[index + 1]
      if (value === undefined) {
        return { ok: false, message: findUsage }
      }
      index += 1
      if (arg === '-name') {
        name = value
        continue
      }
      if (value !== 'f' && value !== 'd') {
        return { ok: false, message: findUsage }
      }
      type = value
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      return { ok: false, message: findUsage }
    }

    if (path !== undefined) {
      return { ok: false, message: 'find: too many arguments' }
    }
    path = arg
  }

  return { ok: true, path: path ?? '.', name, type }
}

function baseName(path: string): string {
  if (path === '/' || path === '~') {
    return path
  }
  const stripped = path.endsWith('/') ? path.replace(/\/+$/, '') : path
  if (stripped === '' || stripped === '~') {
    return stripped === '' ? path : '~'
  }
  const slash = stripped.lastIndexOf('/')
  return slash === -1 ? stripped : stripped.slice(slash + 1)
}

// * matches any sequence, including empty. ? matches one character.
// Every other character, including ".", is literal.
function globMatch(name: string, pattern: string): boolean {
  let nameIndex = 0
  let patternIndex = 0
  let starIndex = -1
  let matchIndex = 0

  while (nameIndex < name.length) {
    const patternChar = pattern[patternIndex]
    if (
      patternIndex < pattern.length &&
      (patternChar === '?' || patternChar === name[nameIndex])
    ) {
      nameIndex += 1
      patternIndex += 1
      continue
    }

    if (patternIndex < pattern.length && patternChar === '*') {
      starIndex = patternIndex
      matchIndex = nameIndex
      patternIndex += 1
      continue
    }

    if (starIndex !== -1) {
      patternIndex = starIndex + 1
      matchIndex += 1
      nameIndex = matchIndex
      continue
    }

    return false
  }

  while (patternIndex < pattern.length && pattern[patternIndex] === '*') {
    patternIndex += 1
  }

  return patternIndex === pattern.length
}

function joinDisplay(prefix: string, name: string): string {
  return prefix.endsWith('/') ? `${prefix}${name}` : `${prefix}/${name}`
}

function matchesFind(
  node: FsNode,
  display: string,
  name: string | null,
  type: FindType | null,
): boolean {
  if (type === 'f' && node.kind !== 'file') {
    return false
  }
  if (type === 'd' && node.kind !== 'directory') {
    return false
  }
  if (name !== null && !globMatch(baseName(display), name)) {
    return false
  }
  return true
}

function collectFind(
  node: FsNode,
  display: string,
  name: string | null,
  type: FindType | null,
  lines: string[],
): void {
  if (matchesFind(node, display, name, type)) {
    lines.push(display)
  }
  if (node.kind !== 'directory') {
    return
  }
  for (const child of byName(node.children)) {
    collectFind(child, joinDisplay(display, child.name), name, type, lines)
  }
}

export function findLines(args: readonly string[], cwd = ''): CommandOutput {
  const request = parseFindArgs(args)
  if (!request.ok) {
    return commandOutput([request.message], false)
  }

  const found = walk(request.path, cwd)
  if (!found.ok) {
    return commandOutput([pathError('find', request.path, found.reason)], false)
  }

  const lines: string[] = []
  collectFind(found.node, request.path, request.name, request.type, lines)
  return commandOutput(lines)
}

export function changeDirectory(
  cwd: string,
  args: readonly string[],
): { cwd: string; lines: string[] } {
  if (args.length === 0) {
    return { cwd: '', lines: [] }
  }
  if (args.length > 1) {
    return { cwd, lines: ['cd: too many arguments'] }
  }

  const target = args[0]
  const found = walk(target, cwd)
  if (!found.ok) {
    return { cwd, lines: [pathError('cd', target, found.reason)] }
  }
  if (found.node.kind !== 'directory') {
    return { cwd, lines: [pathError('cd', target, 'not_directory')] }
  }
  return { cwd: found.segments.join('/'), lines: [] }
}
