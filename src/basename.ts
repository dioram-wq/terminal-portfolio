// basename prints the last component of each path. Trailing slashes are
// stripped first. A suffix is removed when it matches the end of that
// component and is not the whole component. -a treats every operand as a
// path, and -s SUFFIX removes SUFFIX and implies -a. Paths are strings, so
// they need not exist. basename does not read a file or a pipe.

export type BasenameOutput = {
  ok: boolean
  lines: readonly string[]
}

function invalidOption(flag: string): string {
  return `basename: invalid option -- '${flag}'`
}

function stripTrailingSlashes(path: string): string {
  let end = path.length
  while (end > 0 && path[end - 1] === '/') {
    end -= 1
  }
  return path.slice(0, end)
}

// GNU basename: empty stays empty, a path of only slashes is '/', and a
// matching suffix is dropped only when something remains.
export function baseName(path: string, suffix?: string): string {
  if (path === '') {
    return ''
  }

  const trimmed = stripTrailingSlashes(path)
  if (trimmed === '') {
    return '/'
  }

  const slash = trimmed.lastIndexOf('/')
  let name = slash === -1 ? trimmed : trimmed.slice(slash + 1)

  if (
    suffix !== undefined &&
    suffix !== '' &&
    name !== suffix &&
    name.endsWith(suffix)
  ) {
    name = name.slice(0, name.length - suffix.length)
  }

  return name
}

type BasenameRequest = {
  names: string[]
  suffix: string | undefined
}

function parseBasenameArgs(
  args: readonly string[],
): { ok: true; request: BasenameRequest } | { ok: false; message: string } {
  let multiple = false
  let suffix: string | undefined
  let optionsDone = false
  const operands: string[] = []

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (let offset = 1; offset < arg.length; offset += 1) {
        const flag = arg[offset] ?? ''
        if (flag === 'a') {
          multiple = true
          continue
        }
        if (flag === 's') {
          const attached = arg.slice(offset + 1)
          if (attached !== '') {
            suffix = attached
            multiple = true
            break
          }
          const next = args[index + 1]
          if (next === undefined) {
            return {
              ok: false,
              message: "basename: option requires an argument -- 's'",
            }
          }
          suffix = next
          multiple = true
          index += 1
          break
        }
        return { ok: false, message: invalidOption(flag) }
      }
      continue
    }

    operands.push(arg)
  }

  if (operands.length === 0) {
    return { ok: false, message: 'basename: missing operand' }
  }

  if (!multiple) {
    if (operands.length > 2) {
      return {
        ok: false,
        message: `basename: extra operand '${operands[2]}'`,
      }
    }
    return {
      ok: true,
      request: {
        names: [operands[0] ?? ''],
        suffix: operands.length === 2 ? operands[1] : undefined,
      },
    }
  }

  return { ok: true, request: { names: operands, suffix } }
}

export function basenameLines(args: readonly string[]): BasenameOutput {
  const parsed = parseBasenameArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  return {
    ok: true,
    lines: parsed.request.names.map((name) =>
      baseName(name, parsed.request.suffix),
    ),
  }
}
