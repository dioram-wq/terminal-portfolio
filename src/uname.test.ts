import { describe, expect, it } from 'vitest'
import { formatUname, unameInfo, unameLines } from './uname.ts'

const allFields = {
  s: true,
  n: true,
  r: true,
  v: true,
  m: true,
  o: true,
}

describe('unameLines', () => {
  it('prints the kernel name by default', () => {
    expect(unameLines([])).toEqual({
      ok: true,
      lines: [unameInfo.kernelName],
    })
    expect(unameLines(['-s'])).toEqual({
      ok: true,
      lines: [unameInfo.kernelName],
    })
    expect(unameLines(['--'])).toEqual({
      ok: true,
      lines: [unameInfo.kernelName],
    })
  })

  it('prints every field with -a', () => {
    expect(unameLines(['-a'])).toEqual({
      ok: true,
      lines: [formatUname(allFields, unameInfo)],
    })
    expect(unameLines(['-a']).lines[0]).toBe(
      'portfolio portfolio 0.0.0 #1 browser portfolio',
    )
    expect(unameLines(['-as']).lines).toEqual(unameLines(['-a']).lines)
  })

  it('prints selected fields in kernel-name order', () => {
    expect(unameLines(['-n'])).toEqual({
      ok: true,
      lines: [unameInfo.nodename],
    })
    expect(unameLines(['-r'])).toEqual({
      ok: true,
      lines: [unameInfo.kernelRelease],
    })
    expect(unameLines(['-v'])).toEqual({
      ok: true,
      lines: [unameInfo.kernelVersion],
    })
    expect(unameLines(['-m'])).toEqual({
      ok: true,
      lines: [unameInfo.machine],
    })
    expect(unameLines(['-o'])).toEqual({
      ok: true,
      lines: [unameInfo.operatingSystem],
    })
    expect(unameLines(['-nr'])).toEqual({
      ok: true,
      lines: [`${unameInfo.nodename} ${unameInfo.kernelRelease}`],
    })
    expect(unameLines(['-rn'])).toEqual(unameLines(['-nr']))
    expect(unameLines(['-s', '-m'])).toEqual({
      ok: true,
      lines: [`${unameInfo.kernelName} ${unameInfo.machine}`],
    })
    expect(unameLines(['-ms'])).toEqual(unameLines(['-s', '-m']))
  })

  it('uses the provided system information', () => {
    const info = {
      kernelName: 'kernel',
      nodename: 'host',
      kernelRelease: '1.2.3',
      kernelVersion: '#2',
      machine: 'wasm',
      operatingSystem: 'web',
    }
    expect(unameLines(['-a'], info)).toEqual({
      ok: true,
      lines: ['kernel host 1.2.3 #2 wasm web'],
    })
    expect(unameLines([], info)).toEqual({
      ok: true,
      lines: ['kernel'],
    })
  })

  it('rejects an extra operand and unknown flags', () => {
    expect(unameLines(['linux'])).toEqual({
      ok: false,
      lines: ["uname: extra operand 'linux'"],
    })
    expect(unameLines(['--', 'linux'])).toEqual({
      ok: false,
      lines: ["uname: extra operand 'linux'"],
    })
    expect(unameLines(['-x'])).toEqual({
      ok: false,
      lines: ["uname: invalid option -- 'x'"],
    })
    expect(unameLines(['-az'])).toEqual({
      ok: false,
      lines: ["uname: invalid option -- 'z'"],
    })
    expect(unameLines(['-a', 'linux'])).toEqual({
      ok: false,
      lines: ["uname: extra operand 'linux'"],
    })
  })
})
