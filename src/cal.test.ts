import { describe, expect, it } from 'vitest'
import { calendarLines, calLines } from './cal.ts'

const weekdayHeader = 'Su Mo Tu We Th Fr Sa'

const february2024 = [
  '   February 2024',
  weekdayHeader,
  '             1  2  3',
  ' 4  5  6  7  8  9 10',
  '11 12 13 14 15 16 17',
  '18 19 20 21 22 23 24',
  '25 26 27 28 29',
]

const monthNames = [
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

function daysIn(lines: readonly string[]): number[] {
  const days: number[] = []
  for (const week of lines.slice(2)) {
    const padded = week.padEnd(weekdayHeader.length, ' ')
    for (let column = 0; column < 7; column += 1) {
      const cell = padded.slice(column * 3, column * 3 + 2)
      if (cell === '  ') {
        continue
      }
      days.push(Number(cell))
    }
  }
  return days
}

function firstColumn(lines: readonly string[]): number {
  const row = (lines[2] ?? '').padEnd(weekdayHeader.length, ' ')
  for (let column = 0; column < 7; column += 1) {
    if (row.slice(column * 3, column * 3 + 2).trim() !== '') {
      return column
    }
  }
  return -1
}

describe('calendarLines', () => {
  it('prints leap and common Februaries, including century years', () => {
    expect(calendarLines(2024, 2)).toEqual(february2024)
    expect(calendarLines(2023, 2)).toEqual([
      '   February 2023',
      weekdayHeader,
      '          1  2  3  4',
      ' 5  6  7  8  9 10 11',
      '12 13 14 15 16 17 18',
      '19 20 21 22 23 24 25',
      '26 27 28',
    ])
    expect(calendarLines(1900, 2)).toEqual([
      '   February 1900',
      weekdayHeader,
      '             1  2  3',
      ' 4  5  6  7  8  9 10',
      '11 12 13 14 15 16 17',
      '18 19 20 21 22 23 24',
      '25 26 27 28',
    ])
    expect(calendarLines(2000, 2)).toEqual([
      '   February 2000',
      weekdayHeader,
      '       1  2  3  4  5',
      ' 6  7  8  9 10 11 12',
      '13 14 15 16 17 18 19',
      '20 21 22 23 24 25 26',
      '27 28 29',
    ])
    expect(calendarLines(2015, 2)).toEqual([
      '   February 2015',
      weekdayHeader,
      ' 1  2  3  4  5  6  7',
      ' 8  9 10 11 12 13 14',
      '15 16 17 18 19 20 21',
      '22 23 24 25 26 27 28',
    ])
  })

  it('prints 30-day and 31-day months, including a six-week month', () => {
    expect(calendarLines(2024, 4)).toEqual([
      '     April 2024',
      weekdayHeader,
      '    1  2  3  4  5  6',
      ' 7  8  9 10 11 12 13',
      '14 15 16 17 18 19 20',
      '21 22 23 24 25 26 27',
      '28 29 30',
    ])
    expect(calendarLines(2024, 9)).toEqual([
      '   September 2024',
      weekdayHeader,
      ' 1  2  3  4  5  6  7',
      ' 8  9 10 11 12 13 14',
      '15 16 17 18 19 20 21',
      '22 23 24 25 26 27 28',
      '29 30',
    ])
    expect(calendarLines(2024, 1)).toEqual([
      '    January 2024',
      weekdayHeader,
      '    1  2  3  4  5  6',
      ' 7  8  9 10 11 12 13',
      '14 15 16 17 18 19 20',
      '21 22 23 24 25 26 27',
      '28 29 30 31',
    ])
    expect(calendarLines(2024, 3)).toEqual([
      '     March 2024',
      weekdayHeader,
      '                1  2',
      ' 3  4  5  6  7  8  9',
      '10 11 12 13 14 15 16',
      '17 18 19 20 21 22 23',
      '24 25 26 27 28 29 30',
      '31',
    ])
  })

  it('centers a short year and the last supported year', () => {
    expect(calendarLines(1, 1)).toEqual([
      '     January 1',
      weekdayHeader,
      '    1  2  3  4  5  6',
      ' 7  8  9 10 11 12 13',
      '14 15 16 17 18 19 20',
      '21 22 23 24 25 26 27',
      '28 29 30 31',
    ])
    expect(calendarLines(1, 5)).toEqual([
      '       May 1',
      weekdayHeader,
      '       1  2  3  4  5',
      ' 6  7  8  9 10 11 12',
      '13 14 15 16 17 18 19',
      '20 21 22 23 24 25 26',
      '27 28 29 30 31',
    ])
    expect(calendarLines(9999, 12)[0]).toBe('   December 9999')
    expect(daysIn(calendarLines(9999, 12))).toHaveLength(31)
  })

  it('aligns every day with the weekday row and leaves no trailing spaces', () => {
    const years = [
      1, 4, 99, 100, 400, 1900, 2000, 2023, 2024, 2026, 9999,
    ]
    for (const year of years) {
      for (let month = 1; month <= 12; month += 1) {
        const lines = calendarLines(year, month)
        const title = `${monthNames[month - 1]} ${year}`
        const pad = Math.floor((weekdayHeader.length - title.length) / 2)
        const cursor = new Date(0)
        cursor.setFullYear(year, month, 0)
        const days = cursor.getDate()
        cursor.setFullYear(year, month - 1, 1)

        expect(lines[0]).toBe(`${' '.repeat(pad)}${title}`)
        expect(lines[1]).toBe(weekdayHeader)
        expect(lines.length).toBeGreaterThanOrEqual(6)
        expect(lines.length).toBeLessThanOrEqual(8)
        for (const line of lines) {
          expect(line).toBe(line.trimEnd())
          expect(line.length).toBeLessThanOrEqual(weekdayHeader.length)
        }
        expect(daysIn(lines)).toEqual(
          Array.from({ length: days }, (_, index) => index + 1),
        )
        expect(firstColumn(lines)).toBe(cursor.getDay())
      }
    }
  })
})

describe('calLines', () => {
  it('prints the pinned local month when no arguments are given', () => {
    const now = new Date(2026, 11, 16, 15, 50, 42)
    expect(calLines([], now)).toEqual({
      ok: true,
      lines: calendarLines(2026, 12),
    })

    const ancient = new Date(0)
    ancient.setFullYear(1, 0, 15)
    expect(calLines([], ancient)).toEqual({
      ok: true,
      lines: calendarLines(1, 1),
    })
  })

  it('prints the month and year, including a leading zero', () => {
    expect(calLines(['2', '2024'])).toEqual({
      ok: true,
      lines: february2024,
    })
    expect(calLines(['02', '2024'])).toEqual(calLines(['2', '2024']))
    expect(calLines(['2', '02024'])).toEqual(calLines(['2', '2024']))
    expect(calLines(['12', '9999']).lines[0]).toBe('   December 9999')
    expect(calLines(['1', '1']).lines).toEqual(calendarLines(1, 1))
  })

  it('reports a flag, the wrong number of arguments, and a bad month or year', () => {
    expect(calLines(['-x'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- 'x'"],
    })
    expect(calLines(['-xy'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- 'x'"],
    })
    expect(calLines(['-'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- '-'"],
    })
    expect(calLines(['--'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- '-'"],
    })
    expect(calLines(['--help'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- '-'"],
    })
    expect(calLines(['2', '-1'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- '1'"],
    })
    expect(calLines(['-n', '2', '2024'])).toEqual({
      ok: false,
      lines: ["cal: invalid option -- 'n'"],
    })
    expect(calLines(['2'])).toEqual({
      ok: false,
      lines: ['cal: usage: cal [month year]'],
    })
    expect(calLines(['2024'])).toEqual({
      ok: false,
      lines: ['cal: usage: cal [month year]'],
    })
    expect(calLines(['2', '2024', '1'])).toEqual({
      ok: false,
      lines: ['cal: too many arguments'],
    })
    expect(calLines(['2', '2024', 'extra'])).toEqual({
      ok: false,
      lines: ['cal: too many arguments'],
    })
    expect(calLines(['foo', '2024'])).toEqual({
      ok: false,
      lines: ["cal: invalid month: 'foo'"],
    })
    expect(calLines(['2.5', '2024'])).toEqual({
      ok: false,
      lines: ["cal: invalid month: '2.5'"],
    })
    expect(calLines(['+2', '2024'])).toEqual({
      ok: false,
      lines: ["cal: invalid month: '+2'"],
    })
    expect(calLines(['0', '2024'])).toEqual({
      ok: false,
      lines: ["cal: invalid month: '0'"],
    })
    expect(calLines(['13', '2024'])).toEqual({
      ok: false,
      lines: ["cal: invalid month: '13'"],
    })
    expect(calLines(['2024', '2'])).toEqual({
      ok: false,
      lines: ["cal: invalid month: '2024'"],
    })
    expect(calLines(['2', 'bar'])).toEqual({
      ok: false,
      lines: ["cal: invalid year: 'bar'"],
    })
    expect(calLines(['2', '2024.5'])).toEqual({
      ok: false,
      lines: ["cal: invalid year: '2024.5'"],
    })
    expect(calLines(['2', '2e3'])).toEqual({
      ok: false,
      lines: ["cal: invalid year: '2e3'"],
    })
    expect(calLines(['2', '0'])).toEqual({
      ok: false,
      lines: ["cal: invalid year: '0'"],
    })
    expect(calLines(['2', '10000'])).toEqual({
      ok: false,
      lines: ["cal: invalid year: '10000'"],
    })
    expect(calLines(['2', '99999'])).toEqual({
      ok: false,
      lines: ["cal: invalid year: '99999'"],
    })
  })
})
