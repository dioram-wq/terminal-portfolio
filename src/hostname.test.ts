import { describe, expect, it } from 'vitest'
import { hostnameLines } from './hostname.ts'

describe('hostnameLines', () => {
  it('prints the provided host name', () => {
    expect(hostnameLines([], 'portfolio')).toEqual({
      ok: true,
      lines: ['portfolio'],
    })
    expect(hostnameLines(['--'], 'portfolio')).toEqual({
      ok: true,
      lines: ['portfolio'],
    })
  })

  it('rejects an extra operand and unknown flags', () => {
    expect(hostnameLines(['box'], 'portfolio')).toEqual({
      ok: false,
      lines: ["hostname: extra operand 'box'"],
    })
    expect(hostnameLines(['--', 'box'], 'portfolio')).toEqual({
      ok: false,
      lines: ["hostname: extra operand 'box'"],
    })
    expect(hostnameLines(['-x'], 'portfolio')).toEqual({
      ok: false,
      lines: ["hostname: invalid option -- 'x'"],
    })
    expect(hostnameLines(['-s'], 'portfolio')).toEqual({
      ok: false,
      lines: ["hostname: invalid option -- 's'"],
    })
    expect(hostnameLines(['-f', 'box'], 'portfolio')).toEqual({
      ok: false,
      lines: ["hostname: invalid option -- 'f'"],
    })
  })
})
