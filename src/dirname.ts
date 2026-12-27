// dirname prints the directory part of each path. Trailing slashes are
// stripped first. A path with no remaining directory prints '.', and a root
// path prints '/'. Paths are strings, so they need not exist. dirname does
// not read a file or a pipe.

export type DirnameOutput = {
  ok: boolean
  lines: readonly string[]
}

function invalidOption(flag: string): string {
  return `dirname: invalid option -- '${flag}'`
}

// GNU dirname: empty and a lone name are '.', a path of only slashes is '/',
// and leading '//' is kept when a name still follows it.
export function dirName(path: string): string {
  if (path === '') {
    return '.'
  }

  let end = path.length
  while (end > 1 && path[end - 1] === '/') {
    end -= 1
  }
  const trimmed = path.slice(0, end)

  const slash = trimmed.lastIndexOf('/')
  if (slash === -1) {
    return '.'
  }

  let prefixEnd = slash
  while (prefixEnd > 0 && trimmed[prefixEnd - 1] === '/') {
    prefixEnd -= 1
  }

  if (prefixEnd === 0) {
    return trimmed.startsWith('/') ? '/' : '.'
  }

  return trimmed.slice(0, prefixEnd)
}

function parseDirnameArgs(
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
    return { ok: false, message: 'dirname: missing operand' }
  }

  return { ok: true, names }
}

export function dirnameLines(args: readonly string[]): DirnameOutput {
  const parsed = parseDirnameArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  return { ok: true, lines: parsed.names.map((name) => dirName(name)) }
}
