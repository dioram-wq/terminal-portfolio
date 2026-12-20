// cal prints one month. With no arguments that month is the current local
// month. Two arguments are a month (1-12) and a year (1-9999). Anything that
// starts with - is an unknown flag. The clock is an argument so a test can
// pin the month. cal does not read a file or a pipe.

export type CalOutput = {
  ok: boolean
  lines: readonly string[]
}

const WEEKDAY_HEADER = 'Su Mo Tu We Th Fr Sa'

const MONTH_NAMES = [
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

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const

// Offsets for the weekday of a proleptic Gregorian date. Sunday is 0.
const MONTH_OFFSET = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4] as const

const usage = 'cal: usage: cal [month year]'

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) {
    return 29
  }
  return MONTH_LENGTHS[month - 1] ?? 0
}

function weekday(year: number, month: number, day: number): number {
  const y = month < 3 ? year - 1 : year
  const offset = MONTH_OFFSET[month - 1] ?? 0
  return (
    (y +
      Math.floor(y / 4) -
      Math.floor(y / 100) +
      Math.floor(y / 400) +
      offset +
      day) %
    7
  )
}

function center(text: string, width: number): string {
  const gap = width - text.length
  if (gap <= 0) {
    return text
  }
  return `${' '.repeat(Math.floor(gap / 2))}${text}`
}

function formatWeek(cells: readonly (number | null)[]): string {
  let end = cells.length
  while (end > 0 && cells[end - 1] === null) {
    end -= 1
  }

  return cells
    .slice(0, end)
    .map((day) => (day === null ? '  ' : String(day).padStart(2, ' ')))
    .join(' ')
}

export function calendarLines(year: number, month: number): string[] {
  const name = MONTH_NAMES[month - 1] ?? ''
  const lines = [
    center(`${name} ${year}`, WEEKDAY_HEADER.length),
    WEEKDAY_HEADER,
  ]
  const total = daysInMonth(year, month)
  const start = weekday(year, month, 1)
  let day = 1

  while (day <= total) {
    const cells: (number | null)[] = []
    for (let column = 0; column < 7; column += 1) {
      if (day > total || (day === 1 && column < start)) {
        cells.push(null)
        continue
      }
      cells.push(day)
      day += 1
    }
    lines.push(formatWeek(cells))
  }

  return lines
}

function invalidOption(arg: string): string {
  const flag = arg.length < 2 ? '-' : (arg[1] ?? '-')
  return `cal: invalid option -- '${flag}'`
}

function integerInRange(
  value: string,
  min: number,
  max: number,
): number | null {
  if (!/^\d+$/.test(value)) {
    return null
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    return null
  }
  return parsed
}

function parseCalArgs(
  args: readonly string[],
):
  | { ok: true; month: number | null; year: number | null }
  | { ok: false; message: string } {
  for (const arg of args) {
    if (arg.startsWith('-')) {
      return { ok: false, message: invalidOption(arg) }
    }
  }

  if (args.length === 0) {
    return { ok: true, month: null, year: null }
  }

  if (args.length === 1) {
    return { ok: false, message: usage }
  }

  if (args.length > 2) {
    return { ok: false, message: 'cal: too many arguments' }
  }

  const monthText = args[0] ?? ''
  const month = integerInRange(monthText, 1, 12)
  if (month === null) {
    return { ok: false, message: `cal: invalid month: '${monthText}'` }
  }

  const yearText = args[1] ?? ''
  const year = integerInRange(yearText, 1, 9999)
  if (year === null) {
    return { ok: false, message: `cal: invalid year: '${yearText}'` }
  }

  return { ok: true, month, year }
}

export function calLines(
  args: readonly string[],
  now: Date = new Date(),
): CalOutput {
  const request = parseCalArgs(args)
  if (!request.ok) {
    return { ok: false, lines: [request.message] }
  }

  const month = request.month ?? now.getMonth() + 1
  const year = request.year ?? now.getFullYear()
  return { ok: true, lines: calendarLines(year, month) }
}
