// date prints the current local time, or UTC with -u. The shell splits on
// spaces and has no quotes, so every word after a leading + is the format.
// -u is a flag wherever it appears before --. The clock is an argument so a
// test can pin the moment.

export const defaultDateFormat = '%a %b %e %H:%M:%S %Z %Y'

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const
const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export type DateOutput = {
  ok: boolean
  lines: readonly string[]
}

export type FormatResult =
  | { ok: true; text: string }
  | { ok: false; conversion: string }

type ClockFields = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  weekday: number
}

function fields(now: Date, utc: boolean): ClockFields {
  if (utc) {
    return {
      year: now.getUTCFullYear(),
      month: now.getUTCMonth(),
      day: now.getUTCDate(),
      hour: now.getUTCHours(),
      minute: now.getUTCMinutes(),
      second: now.getUTCSeconds(),
      weekday: now.getUTCDay(),
    }
  }

  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    second: now.getSeconds(),
    weekday: now.getDay(),
  }
}

function zoneName(now: Date, utc: boolean): string {
  if (utc) {
    return 'UTC'
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZoneName: 'short',
    hour: 'numeric',
  }).formatToParts(now)
  const zone = parts.find((part) => part.type === 'timeZoneName')
  return zone?.value ?? ''
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0')
}

function convert(spec: string, now: Date, utc: boolean): string | null {
  const clock = fields(now, utc)
  switch (spec) {
    case 'Y':
      return pad(clock.year, 4)
    case 'm':
      return pad(clock.month + 1, 2)
    case 'd':
      return pad(clock.day, 2)
    case 'e':
      return String(clock.day).padStart(2, ' ')
    case 'H':
      return pad(clock.hour, 2)
    case 'M':
      return pad(clock.minute, 2)
    case 'S':
      return pad(clock.second, 2)
    case 'a':
      return WEEKDAY_SHORT[clock.weekday] ?? ''
    case 'A':
      return WEEKDAY_LONG[clock.weekday] ?? ''
    case 'b':
      return MONTH_SHORT[clock.month] ?? ''
    case 'B':
      return MONTH_LONG[clock.month] ?? ''
    case 'Z':
      return zoneName(now, utc)
    case '%':
      return '%'
    default:
      return null
  }
}

export function formatDate(
  now: Date,
  format: string,
  utc: boolean,
): FormatResult {
  let text = ''

  for (let index = 0; index < format.length; index += 1) {
    const character = format[index] ?? ''
    if (character !== '%') {
      text += character
      continue
    }

    const spec = format[index + 1]
    if (spec === undefined) {
      return { ok: false, conversion: '%' }
    }

    const value = convert(spec, now, utc)
    if (value === null) {
      return { ok: false, conversion: `%${spec}` }
    }

    text += value
    index += 1
  }

  return { ok: true, text }
}

function parseDateArgs(
  args: readonly string[],
):
  | { ok: true; utc: boolean; format: string | null }
  | { ok: false; message: string } {
  let optionsDone = false
  let utc = false
  const operands: string[] = []

  for (const arg of args) {
    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    if (!optionsDone && arg.startsWith('-') && arg.length > 1) {
      for (const flag of arg.slice(1)) {
        if (flag === 'u') {
          utc = true
        } else {
          return { ok: false, message: `date: invalid option -- '${flag}'` }
        }
      }
      continue
    }

    operands.push(arg)
  }

  if (operands.length === 0) {
    return { ok: true, utc, format: null }
  }

  const first = operands[0] ?? ''
  if (!first.startsWith('+')) {
    return { ok: false, message: `date: extra operand '${first}'` }
  }

  return {
    ok: true,
    utc,
    format: [first.slice(1), ...operands.slice(1)].join(' '),
  }
}

export function dateLines(
  args: readonly string[],
  now: Date = new Date(),
): DateOutput {
  const request = parseDateArgs(args)
  if (!request.ok) {
    return { ok: false, lines: [request.message] }
  }

  const formatted = formatDate(
    now,
    request.format ?? defaultDateFormat,
    request.utc,
  )
  if (!formatted.ok) {
    return {
      ok: false,
      lines: [`date: invalid conversion '${formatted.conversion}'`],
    }
  }

  return { ok: true, lines: [formatted.text] }
}
