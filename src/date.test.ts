import { describe, expect, it } from 'vitest'
import { dateLines, defaultDateFormat, formatDate } from './date.ts'

const utcMoment = new Date(Date.UTC(2026, 11, 16, 15, 50, 42))
const utcMorning = new Date(Date.UTC(2024, 0, 5, 3, 4, 5))

function localStamp(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return [
    String(now.getFullYear()).padStart(4, '0'),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join(' ')
}

function localZone(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZoneName: 'short',
    hour: 'numeric',
  }).formatToParts(now)
  return parts.find((part) => part.type === 'timeZoneName')?.value ?? ''
}

describe('formatDate', () => {
  it('formats a UTC instant with the default layout', () => {
    expect(formatDate(utcMoment, defaultDateFormat, true)).toEqual({
      ok: true,
      text: 'Wed Dec 16 15:50:42 UTC 2026',
    })
    expect(formatDate(utcMorning, defaultDateFormat, true)).toEqual({
      ok: true,
      text: 'Fri Jan  5 03:04:05 UTC 2024',
    })
  })

  it('prints each conversion, including padding and a literal percent', () => {
    expect(formatDate(utcMorning, '%Y-%m-%d %H:%M:%S', true)).toEqual({
      ok: true,
      text: '2024-01-05 03:04:05',
    })
    expect(formatDate(utcMorning, '%e', true)).toEqual({ ok: true, text: ' 5' })
    expect(formatDate(utcMorning, '%d', true)).toEqual({ ok: true, text: '05' })
    expect(formatDate(utcMoment, '%a %A %b %B %Z %%', true)).toEqual({
      ok: true,
      text: 'Wed Wednesday Dec December UTC %',
    })
    expect(formatDate(utcMoment, '100%%', true)).toEqual({
      ok: true,
      text: '100%',
    })
    expect(formatDate(utcMoment, '', true)).toEqual({ ok: true, text: '' })
    expect(formatDate(utcMoment, 'plain', true)).toEqual({
      ok: true,
      text: 'plain',
    })
  })

  it('rejects an unknown or unfinished conversion', () => {
    expect(formatDate(utcMoment, '%q', true)).toEqual({
      ok: false,
      conversion: '%q',
    })
    expect(formatDate(utcMoment, '%Y%', true)).toEqual({
      ok: false,
      conversion: '%',
    })
    expect(formatDate(utcMoment, '%', true)).toEqual({
      ok: false,
      conversion: '%',
    })
    expect(formatDate(utcMoment, 'ok %Y bad %q', true)).toEqual({
      ok: false,
      conversion: '%q',
    })
  })

  it('uses local fields when UTC is off', () => {
    const now = new Date(2026, 11, 16, 15, 50, 42)
    expect(formatDate(now, '%Y %m %d %H %M %S', false)).toEqual({
      ok: true,
      text: localStamp(now),
    })
    expect(formatDate(now, '%e', false)).toEqual({
      ok: true,
      text: String(now.getDate()).padStart(2, ' '),
    })
    expect(formatDate(now, '%Z', false)).toEqual({
      ok: true,
      text: localZone(now),
    })
    expect(formatDate(now, '%a %A %b %B', false).ok).toBe(true)
  })
})

describe('dateLines', () => {
  it('prints local time by default and UTC with -u', () => {
    const local = formatDate(utcMoment, defaultDateFormat, false)
    if (!local.ok) {
      throw new Error(local.conversion)
    }
    expect(dateLines([], utcMoment)).toEqual({ ok: true, lines: [local.text] })
    expect(dateLines(['-u'], utcMoment)).toEqual({
      ok: true,
      lines: ['Wed Dec 16 15:50:42 UTC 2026'],
    })
    expect(dateLines(['-uu'], utcMoment)).toEqual(dateLines(['-u'], utcMoment))
    expect(dateLines(['-u', '-u'], utcMorning)).toEqual({
      ok: true,
      lines: ['Fri Jan  5 03:04:05 UTC 2024'],
    })
  })

  it('reads a format that may include spaces, in any order with -u', () => {
    expect(dateLines(['+%Y-%m-%d'], utcMorning)).toEqual({
      ok: true,
      lines: ['2024-01-05'],
    })
    expect(dateLines(['-u', '+%Y-%m-%d'], utcMorning)).toEqual({
      ok: true,
      lines: ['2024-01-05'],
    })
    expect(dateLines(['+%Y-%m-%d', '-u'], utcMorning)).toEqual({
      ok: true,
      lines: ['2024-01-05'],
    })
    expect(dateLines(['+', '-u'], utcMoment)).toEqual({ ok: true, lines: [''] })
    expect(dateLines(['+%a', '%b', '%e'], utcMorning)).toEqual({
      ok: true,
      lines: ['Fri Jan  5'],
    })
    expect(dateLines(['-u', '+%H:%M:%S'], utcMorning)).toEqual({
      ok: true,
      lines: ['03:04:05'],
    })
    expect(dateLines(['--', '+%Y'], utcMorning)).toEqual({
      ok: true,
      lines: ['2024'],
    })
    expect(dateLines(['-u', '--', '+%a', '-u'], utcMorning)).toEqual({
      ok: true,
      lines: ['Fri -u'],
    })
  })

  it('reports a bad flag, a non-format argument, and a bad conversion', () => {
    expect(dateLines(['-x'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: invalid option -- 'x'"],
    })
    expect(dateLines(['-ux'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: invalid option -- 'x'"],
    })
    expect(dateLines(['hello'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: extra operand 'hello'"],
    })
    expect(dateLines(['--', '-u'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: extra operand '-u'"],
    })
    expect(dateLines(['-'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: extra operand '-'"],
    })
    expect(dateLines(['+%q'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: invalid conversion '%q'"],
    })
    expect(dateLines(['-u', '+%Y%'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: invalid conversion '%'"],
    })
    expect(dateLines(['+%Y', 'ok', '%q'], utcMoment)).toEqual({
      ok: false,
      lines: ["date: invalid conversion '%q'"],
    })
  })
})
