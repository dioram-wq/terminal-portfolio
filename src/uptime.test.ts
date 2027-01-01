import { describe, expect, it } from 'vitest'
import {
  elapsedMs,
  formatPrettyUptime,
  formatUptime,
  formatUptimeDuration,
  loadAverage,
  sessionUsers,
  uptimeLines,
} from './uptime.ts'

const started = new Date(2026, 11, 16, 14, 38, 12).getTime()
const now = new Date(2026, 11, 16, 15, 50, 42)

function minutes(count: number): number {
  return count * 60_000
}

describe('formatUptimeDuration', () => {
  it('prints minutes, then hours, then days', () => {
    expect(formatUptimeDuration(0)).toBe('0 min')
    expect(formatUptimeDuration(minutes(1))).toBe('1 min')
    expect(formatUptimeDuration(minutes(59))).toBe('59 min')
    expect(formatUptimeDuration(minutes(60))).toBe('1:00')
    expect(formatUptimeDuration(minutes(65))).toBe('1:05')
    expect(formatUptimeDuration(minutes(24 * 60))).toBe('1 day, 0:00')
    expect(formatUptimeDuration(minutes(2 * 24 * 60 + 3 * 60 + 4))).toBe(
      '2 days, 3:04',
    )
  })
})

describe('formatPrettyUptime', () => {
  it('prints a pretty duration and omits zero units', () => {
    expect(formatPrettyUptime(0)).toBe('up 0 minutes')
    expect(formatPrettyUptime(minutes(1))).toBe('up 1 minute')
    expect(formatPrettyUptime(minutes(12))).toBe('up 12 minutes')
    expect(formatPrettyUptime(minutes(60))).toBe('up 1 hour')
    expect(formatPrettyUptime(minutes(65))).toBe('up 1 hour, 5 minutes')
    expect(formatPrettyUptime(minutes(24 * 60))).toBe('up 1 day')
    expect(formatPrettyUptime(minutes(2 * 24 * 60 + 3 * 60 + 4))).toBe(
      'up 2 days, 3 hours, 4 minutes',
    )
  })
})

describe('formatUptime', () => {
  it('prints the local time, duration, user count, and load average', () => {
    expect(formatUptime(now, started)).toBe(
      `15:50:42 up 1:12, ${sessionUsers} user, load average: ${loadAverage}`,
    )
  })
})

describe('elapsedMs', () => {
  it('clamps a start in the future to zero', () => {
    expect(elapsedMs(now, now.getTime() + 5_000)).toBe(0)
    expect(elapsedMs(now, started)).toBe(72 * 60_000 + 30_000)
  })
})

describe('uptimeLines', () => {
  it('prints the default line, pretty duration, and session start', () => {
    expect(uptimeLines([], now, started)).toEqual({
      ok: true,
      lines: [formatUptime(now, started)],
    })
    expect(uptimeLines(['--'], now, started)).toEqual(uptimeLines([], now, started))
    expect(uptimeLines(['-p'], now, started)).toEqual({
      ok: true,
      lines: ['up 1 hour, 12 minutes'],
    })
    expect(uptimeLines(['-s'], now, started)).toEqual({
      ok: true,
      lines: ['2026-12-16 14:38:12'],
    })
    expect(uptimeLines(['-p', '-p'], now, started)).toEqual(
      uptimeLines(['-p'], now, started),
    )
    expect(uptimeLines(['--', '-p'], now, started)).toEqual({
      ok: false,
      lines: ["uptime: extra operand '-p'"],
    })
  })

  it('rejects extra operands, combined pretty and since, and unknown flags', () => {
    expect(uptimeLines(['now'], now, started)).toEqual({
      ok: false,
      lines: ["uptime: extra operand 'now'"],
    })
    expect(uptimeLines(['-ps'], now, started)).toEqual({
      ok: false,
      lines: ['uptime: cannot use -p with -s'],
    })
    expect(uptimeLines(['-p', '-s'], now, started)).toEqual({
      ok: false,
      lines: ['uptime: cannot use -p with -s'],
    })
    expect(uptimeLines(['-x'], now, started)).toEqual({
      ok: false,
      lines: ["uptime: invalid option -- 'x'"],
    })
    expect(uptimeLines(['-pz'], now, started)).toEqual({
      ok: false,
      lines: ["uptime: invalid option -- 'z'"],
    })
  })
})
