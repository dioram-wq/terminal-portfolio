// id prints the user and group identity for this fake shell. With no flag
// it prints the user id, the group id, and the groups. -u, -g, and -G
// print one of those fields, and -n prints the name instead of the
// number. The current user is the name shown in the prompt. id does not
// read a file or a pipe.

export type IdOutput = {
  ok: boolean
  lines: readonly string[]
}

export type IdInfo = {
  user: string
  group: string
  uid: number
  gid: number
}

// Fixed identity for this browser shell. The user name matches the prompt.
export const idInfo: IdInfo = {
  user: 'visitor',
  group: 'visitor',
  uid: 1000,
  gid: 1000,
}

type IdMode = 'default' | 'user' | 'group' | 'groups'

type IdRequest = {
  mode: IdMode
  names: boolean
  operand: string | null
}

function invalidOption(flag: string): string {
  return `id: invalid option -- '${flag}'`
}

function parseIdArgs(
  args: readonly string[],
): { ok: true; request: IdRequest } | { ok: false; message: string } {
  let user = false
  let group = false
  let groups = false
  let names = false
  let optionsDone = false
  const operands: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'u') {
          user = true
        } else if (flag === 'g') {
          group = true
        } else if (flag === 'G') {
          groups = true
        } else if (flag === 'n') {
          names = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    operands.push(arg)
  }

  const onlyCount = Number(user) + Number(group) + Number(groups)
  if (onlyCount > 1) {
    return {
      ok: false,
      message: 'id: cannot print "only" of more than one choice',
    }
  }

  if (names && onlyCount === 0) {
    return {
      ok: false,
      message: 'id: cannot print only names or real IDs in default format',
    }
  }

  if (operands.length > 1) {
    return { ok: false, message: `id: extra operand '${operands[1]}'` }
  }

  const mode: IdMode = user
    ? 'user'
    : group
      ? 'group'
      : groups
        ? 'groups'
        : 'default'

  return {
    ok: true,
    request: {
      mode,
      names,
      operand: operands[0] ?? null,
    },
  }
}

function formatDefault(info: IdInfo): string {
  return `uid=${info.uid}(${info.user}) gid=${info.gid}(${info.group}) groups=${info.gid}(${info.group})`
}

export function formatId(mode: IdMode, names: boolean, info: IdInfo): string {
  if (mode === 'user') {
    return names ? info.user : String(info.uid)
  }
  if (mode === 'group' || mode === 'groups') {
    return names ? info.group : String(info.gid)
  }
  return formatDefault(info)
}

export function idLines(
  args: readonly string[],
  info: IdInfo = idInfo,
): IdOutput {
  const parsed = parseIdArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const { request } = parsed
  if (request.operand !== null && request.operand !== info.user) {
    return {
      ok: false,
      lines: [`id: '${request.operand}': no such user`],
    }
  }

  return {
    ok: true,
    lines: [formatId(request.mode, request.names, info)],
  }
}
