// uptime prints how long this shell session has been running. With no
// flag it prints the current local time, the uptime, one user, and a
// load average of 0.00. -p prints a pretty duration, and -s prints when
// the session started. The clock and the session start are arguments so
// a test can pin both. uptime does not read a file or a pipe.

export type UptimeOutput = {
  ok: boolean
  lines: readonly string[]
}

export const sessionUsers = 1
export const loadAverage = '0.00, 0.00, 0.00'

// Captured when the module loads, which is when this browser shell starts.
export const sessionStartedAt = Date.now()

type UptimeMode = 'default' | 'pretty' | 'since'

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0')
}

function clockTime(now: Date): string {
  return `${pad(now.getHours(), 2)}:${pad(now.getMinutes(), 2)}:${pad(now.getSeconds(), 2)}`
}

function sinceStamp(started: Date): string {
  const date = [
    String(started.getFullYear()).padStart(4, '0'),
    pad(started.getMonth() + 1, 2),
    pad(started.getDate(), 2),
  ].join('-')
  return `${date} ${clockTime(started)}`
}

function invalidOption(flag: string): string {
  return `uptime: invalid option -- '${flag}'`
}

function parseUptimeArgs(
  args: readonly string[],
): { ok: true; mode: UptimeMode } | { ok: false; message: string } {
  let pretty = false
  let since = false
  let optionsDone = false

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'p') {
          pretty = true
        } else if (flag === 's') {
          since = true
        } else {
          return { ok: false, message: invalidOption(flag) }
        }
      }
      continue
    }

    return { ok: false, message: `uptime: extra operand '${arg}'` }
  }

  if (pretty && since) {
    return { ok: false, message: 'uptime: cannot use -p with -s' }
  }

  return {
    ok: true,
    mode: pretty ? 'pretty' : since ? 'since' : 'default',
  }
}

export function elapsedMs(now: Date, startedAt: number): number {
  return Math.max(0, now.getTime() - startedAt)
}

function durationParts(ms: number): {
  days: number
  hours: number
  minutes: number
} {
  const totalMinutes = Math.floor(ms / 60_000)
  return {
    days: Math.floor(totalMinutes / (60 * 24)),
    hours: Math.floor((totalMinutes % (60 * 24)) / 60),
    minutes: totalMinutes % 60,
  }
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function formatUptimeDuration(ms: number): string {
  const { days, hours, minutes } = durationParts(ms)
  if (days > 0) {
    return `${plural(days, 'day')}, ${hours}:${pad(minutes, 2)}`
  }
  if (hours > 0) {
    return `${hours}:${pad(minutes, 2)}`
  }
  return `${minutes} min`
}

export function formatPrettyUptime(ms: number): string {
  const { days, hours, minutes } = durationParts(ms)
  const bits: string[] = []
  if (days > 0) {
    bits.push(plural(days, 'day'))
  }
  if (hours > 0) {
    bits.push(plural(hours, 'hour'))
  }
  if (minutes > 0 || bits.length === 0) {
    bits.push(plural(minutes, 'minute'))
  }
  return `up ${bits.join(', ')}`
}

export function formatUptime(now: Date, startedAt: number): string {
  const duration = formatUptimeDuration(elapsedMs(now, startedAt))
  const userWord = sessionUsers === 1 ? 'user' : 'users'
  return `${clockTime(now)} up ${duration}, ${sessionUsers} ${userWord}, load average: ${loadAverage}`
}

export function uptimeLines(
  args: readonly string[],
  now: Date = new Date(),
  startedAt: number = sessionStartedAt,
): UptimeOutput {
  const parsed = parseUptimeArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  if (parsed.mode === 'pretty') {
    return {
      ok: true,
      lines: [formatPrettyUptime(elapsedMs(now, startedAt))],
    }
  }

  if (parsed.mode === 'since') {
    return { ok: true, lines: [sinceStamp(new Date(startedAt))] }
  }

  return { ok: true, lines: [formatUptime(now, startedAt)] }
}
