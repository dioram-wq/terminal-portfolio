import { describe, expect, it } from 'vitest'
import { formatId, idInfo, idLines } from './id.ts'

const defaultLine = formatId('default', false, idInfo)

describe('idLines', () => {
  it('prints the user id, group id, and groups by default', () => {
    expect(idLines([])).toEqual({
      ok: true,
      lines: [defaultLine],
    })
    expect(idLines([]).lines[0]).toBe(
      'uid=1000(visitor) gid=1000(visitor) groups=1000(visitor)',
    )
    expect(idLines(['--'])).toEqual({
      ok: true,
      lines: [defaultLine],
    })
    expect(idLines(['visitor'])).toEqual({
      ok: true,
      lines: [defaultLine],
    })
    expect(idLines(['--', 'visitor'])).toEqual({
      ok: true,
      lines: [defaultLine],
    })
  })

  it('prints one field, and -n prints the name', () => {
    expect(idLines(['-u'])).toEqual({
      ok: true,
      lines: [String(idInfo.uid)],
    })
    expect(idLines(['-g'])).toEqual({
      ok: true,
      lines: [String(idInfo.gid)],
    })
    expect(idLines(['-G'])).toEqual({
      ok: true,
      lines: [String(idInfo.gid)],
    })
    expect(idLines(['-un'])).toEqual({
      ok: true,
      lines: [idInfo.user],
    })
    expect(idLines(['-nu'])).toEqual(idLines(['-un']))
    expect(idLines(['-u', '-n'])).toEqual(idLines(['-un']))
    expect(idLines(['-gn'])).toEqual({
      ok: true,
      lines: [idInfo.group],
    })
    expect(idLines(['-Gn'])).toEqual({
      ok: true,
      lines: [idInfo.group],
    })
    expect(idLines(['-un', 'visitor'])).toEqual({
      ok: true,
      lines: [idInfo.user],
    })
  })

  it('uses the provided identity', () => {
    const info = {
      user: 'guest',
      group: 'users',
      uid: 42,
      gid: 7,
    }
    expect(idLines([], info)).toEqual({
      ok: true,
      lines: ['uid=42(guest) gid=7(users) groups=7(users)'],
    })
    expect(idLines(['-u'], info)).toEqual({
      ok: true,
      lines: ['42'],
    })
    expect(idLines(['-gn'], info)).toEqual({
      ok: true,
      lines: ['users'],
    })
    expect(idLines(['guest'], info)).toEqual({
      ok: true,
      lines: ['uid=42(guest) gid=7(users) groups=7(users)'],
    })
    expect(idLines(['visitor'], info)).toEqual({
      ok: false,
      lines: ["id: 'visitor': no such user"],
    })
  })

  it('rejects a missing user, extra operands, conflicting flags, and unknown flags', () => {
    expect(idLines(['nosuch'])).toEqual({
      ok: false,
      lines: ["id: 'nosuch': no such user"],
    })
    expect(idLines(['visitor', 'extra'])).toEqual({
      ok: false,
      lines: ["id: extra operand 'extra'"],
    })
    expect(idLines(['--', 'visitor', 'extra'])).toEqual({
      ok: false,
      lines: ["id: extra operand 'extra'"],
    })
    expect(idLines(['-ug'])).toEqual({
      ok: false,
      lines: ['id: cannot print "only" of more than one choice'],
    })
    expect(idLines(['-u', '-G'])).toEqual({
      ok: false,
      lines: ['id: cannot print "only" of more than one choice'],
    })
    expect(idLines(['-n'])).toEqual({
      ok: false,
      lines: ['id: cannot print only names or real IDs in default format'],
    })
    expect(idLines(['-x'])).toEqual({
      ok: false,
      lines: ["id: invalid option -- 'x'"],
    })
    expect(idLines(['-uz'])).toEqual({
      ok: false,
      lines: ["id: invalid option -- 'z'"],
    })
    expect(idLines(['--', '-x'])).toEqual({
      ok: false,
      lines: ["id: '-x': no such user"],
    })
  })
})
