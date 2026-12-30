// hostname prints the host name shown in the prompt. This shell cannot
// change that name. hostname does not read a file or a pipe.

export type HostnameOutput = {
  ok: boolean
  lines: readonly string[]
}

function invalidOption(flag: string): string {
  return `hostname: invalid option -- '${flag}'`
}

function parseHostnameArgs(
  args: readonly string[],
): { ok: true } | { ok: false; message: string } {
  let optionsDone = false

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      return { ok: false, message: invalidOption(arg[1] ?? '') }
    }

    return { ok: false, message: `hostname: extra operand '${arg}'` }
  }

  return { ok: true }
}

export function hostnameLines(
  args: readonly string[],
  hostname: string,
): HostnameOutput {
  const parsed = parseHostnameArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  return { ok: true, lines: [hostname] }
}
