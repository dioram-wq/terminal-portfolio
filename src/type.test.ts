import { describe, expect, it } from 'vitest'
import { typeLines } from './type.ts'

describe('typeLines', () => {
  it('reports each known name as a shell command', () => {
    expect(typeLines(['help'])).toEqual({
      ok: true,
      lines: ['help is a shell command'],
    })
    expect(typeLines(['which', 'type'])).toEqual({
      ok: true,
      lines: ['which is a shell command', 'type is a shell command'],
    })
    expect(typeLines(['--', 'pwd'])).toEqual({
      ok: true,
      lines: ['pwd is a shell command'],
    })
  })

  it('prints the kind with -t', () => {
    expect(typeLines(['-t', 'help'])).toEqual({
      ok: true,
      lines: ['command'],
    })
    expect(typeLines(['-tt', 'help', 'pwd'])).toEqual({
      ok: true,
      lines: ['command', 'command'],
    })
    expect(typeLines(['-t', '--', 'help'])).toEqual({
      ok: true,
      lines: ['command'],
    })
  })

  it('keeps going after an unknown name and reports each miss', () => {
    expect(typeLines(['help', 'nosuch', 'pwd'])).toEqual({
      ok: false,
      lines: [
        'help is a shell command',
        'type: nosuch: not found',
        'pwd is a shell command',
      ],
    })
    expect(typeLines(['-t', 'help', 'nosuch'])).toEqual({
      ok: false,
      lines: ['command', 'type: nosuch: not found'],
    })
    expect(typeLines(['Help'])).toEqual({
      ok: false,
      lines: ['type: Help: not found'],
    })
    expect(typeLines(['--', '-t'])).toEqual({
      ok: false,
      lines: ['type: -t: not found'],
    })
  })

  it('rejects a missing operand and unknown flags', () => {
    expect(typeLines([])).toEqual({
      ok: false,
      lines: ['type: missing operand'],
    })
    expect(typeLines(['-t'])).toEqual({
      ok: false,
      lines: ['type: missing operand'],
    })
    expect(typeLines(['--'])).toEqual({
      ok: false,
      lines: ['type: missing operand'],
    })
    expect(typeLines(['-x', 'help'])).toEqual({
      ok: false,
      lines: ["type: invalid option -- 'x'"],
    })
    expect(typeLines(['-tz', 'help'])).toEqual({
      ok: false,
      lines: ["type: invalid option -- 'z'"],
    })
    expect(typeLines(['help', '-x'])).toEqual({
      ok: false,
      lines: ["type: invalid option -- 'x'"],
    })
  })

  it('uses the provided command list', () => {
    expect(typeLines(['theme'], ['theme'])).toEqual({
      ok: true,
      lines: ['theme is a shell command'],
    })
    expect(typeLines(['help'], ['theme'])).toEqual({
      ok: false,
      lines: ['type: help: not found'],
    })
  })
})
