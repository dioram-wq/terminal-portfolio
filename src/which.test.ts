import { describe, expect, it } from 'vitest'
import { whichLines } from './which.ts'

describe('whichLines', () => {
  it('prints each known command name', () => {
    expect(whichLines(['help'])).toEqual({
      ok: true,
      lines: ['help'],
    })
    expect(whichLines(['which', 'type', 'pwd'])).toEqual({
      ok: true,
      lines: ['which', 'type', 'pwd'],
    })
    expect(whichLines(['--', 'help'])).toEqual({
      ok: true,
      lines: ['help'],
    })
  })

  it('keeps going after an unknown name and reports each miss', () => {
    expect(whichLines(['help', 'nosuch', 'pwd'])).toEqual({
      ok: false,
      lines: ['help', 'which: nosuch: not found', 'pwd'],
    })
    expect(whichLines(['Help'])).toEqual({
      ok: false,
      lines: ['which: Help: not found'],
    })
    expect(whichLines(['--', '-x'])).toEqual({
      ok: false,
      lines: ['which: -x: not found'],
    })
  })

  it('rejects a missing operand and unknown flags', () => {
    expect(whichLines([])).toEqual({
      ok: false,
      lines: ['which: missing operand'],
    })
    expect(whichLines(['--'])).toEqual({
      ok: false,
      lines: ['which: missing operand'],
    })
    expect(whichLines(['-x', 'help'])).toEqual({
      ok: false,
      lines: ["which: invalid option -- 'x'"],
    })
    expect(whichLines(['-a', 'help'])).toEqual({
      ok: false,
      lines: ["which: invalid option -- 'a'"],
    })
    expect(whichLines(['help', '-x'])).toEqual({
      ok: false,
      lines: ["which: invalid option -- 'x'"],
    })
  })

  it('uses the provided command list', () => {
    expect(whichLines(['theme'], ['theme'])).toEqual({
      ok: true,
      lines: ['theme'],
    })
    expect(whichLines(['help'], ['theme'])).toEqual({
      ok: false,
      lines: ['which: help: not found'],
    })
  })
})
