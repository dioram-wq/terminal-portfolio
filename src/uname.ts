// uname prints system information for this fake shell. With no flag it
// prints the kernel name. -a prints the kernel name, the host name, the
// kernel release, the kernel version, the machine, and the operating
// system. -s, -n, -r, -v, -m, and -o select those fields. Combined flags
// print in that same order. uname does not read a file or a pipe.

export type UnameOutput = {
  ok: boolean
  lines: readonly string[]
}

export type UnameInfo = {
  kernelName: string
  nodename: string
  kernelRelease: string
  kernelVersion: string
  machine: string
  operatingSystem: string
}

// Fixed identity for this browser shell. The host name matches the prompt.
export const unameInfo: UnameInfo = {
  kernelName: 'portfolio',
  nodename: 'portfolio',
  kernelRelease: '0.0.0',
  kernelVersion: '#1',
  machine: 'browser',
  operatingSystem: 'portfolio',
}

const FIELD_ORDER = ['s', 'n', 'r', 'v', 'm', 'o'] as const

type UnameField = (typeof FIELD_ORDER)[number]

type UnameFlags = {
  s: boolean
  n: boolean
  r: boolean
  v: boolean
  m: boolean
  o: boolean
}

function invalidOption(flag: string): string {
  return `uname: invalid option -- '${flag}'`
}

function emptyFlags(): UnameFlags {
  return { s: false, n: false, r: false, v: false, m: false, o: false }
}

function isField(flag: string): flag is UnameField {
  return FIELD_ORDER.some((field) => field === flag)
}

function parseUnameArgs(
  args: readonly string[],
): { ok: true; flags: UnameFlags } | { ok: false; message: string } {
  const flags = emptyFlags()
  let all = false
  let optionsDone = false

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'a') {
          all = true
        } else if (isField(flag)) {
          flags[flag] = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    return { ok: false, message: `uname: extra operand '${arg}'` }
  }

  if (all) {
    return {
      ok: true,
      flags: { s: true, n: true, r: true, v: true, m: true, o: true },
    }
  }

  if (!FIELD_ORDER.some((field) => flags[field])) {
    flags.s = true
  }

  return { ok: true, flags }
}

function fieldValue(field: UnameField, info: UnameInfo): string {
  switch (field) {
    case 's':
      return info.kernelName
    case 'n':
      return info.nodename
    case 'r':
      return info.kernelRelease
    case 'v':
      return info.kernelVersion
    case 'm':
      return info.machine
    case 'o':
      return info.operatingSystem
  }
}

export function formatUname(flags: UnameFlags, info: UnameInfo): string {
  return FIELD_ORDER.filter((field) => flags[field])
    .map((field) => fieldValue(field, info))
    .join(' ')
}

export function unameLines(
  args: readonly string[],
  info: UnameInfo = unameInfo,
): UnameOutput {
  const parsed = parseUnameArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  return { ok: true, lines: [formatUname(parsed.flags, info)] }
}
