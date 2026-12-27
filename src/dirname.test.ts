import { describe, expect, it } from 'vitest'
import { dirName, dirnameLines } from './dirname.ts'

describe('dirName', () => {
  it('prints the directory part, using . or / when needed', () => {
    expect(dirName('')).toBe('.')
    expect(dirName('/')).toBe('/')
    expect(dirName('//')).toBe('/')
    expect(dirName('///')).toBe('/')
    expect(dirName('.')).toBe('.')
    expect(dirName('..')).toBe('.')
    expect(dirName('foo')).toBe('.')
    expect(dirName('foo/')).toBe('.')
    expect(dirName('foo//')).toBe('.')
    expect(dirName('/foo')).toBe('/')
    expect(dirName('/foo/')).toBe('/')
    expect(dirName('/foo/bar')).toBe('/foo')
    expect(dirName('/foo/bar/')).toBe('/foo')
    expect(dirName('foo/bar')).toBe('foo')
    expect(dirName('foo/bar/')).toBe('foo')
    expect(dirName('foo//bar')).toBe('foo')
    expect(dirName('/usr/local/')).toBe('/usr')
    expect(dirName('a/b/c')).toBe('a/b')
    expect(dirName('~/projects')).toBe('~')
    expect(dirName('~/projects/')).toBe('~')
    expect(dirName('about.txt')).toBe('.')
    expect(dirName('projects/code-racer.txt')).toBe('projects')
    expect(dirName('//usr')).toBe('/')
    expect(dirName('//usr/bin')).toBe('//usr')
    expect(dirName('///usr')).toBe('/')
    expect(dirName('///usr/bin')).toBe('///usr')
    expect(dirName('/foo//bar')).toBe('/foo')
    expect(dirName('./foo')).toBe('.')
    expect(dirName('../foo')).toBe('..')
    expect(dirName('foo/.')).toBe('foo')
    expect(dirName('/.')).toBe('/')
    expect(dirName('.//')).toBe('.')
    expect(dirName('-')).toBe('.')
  })
})

describe('dirnameLines', () => {
  it('prints the directory part of each path', () => {
    expect(dirnameLines(['/usr/bin/sort'])).toEqual({
      ok: true,
      lines: ['/usr/bin'],
    })
    expect(dirnameLines(['stdio.h'])).toEqual({
      ok: true,
      lines: ['.'],
    })
    expect(dirnameLines(['/usr/bin/', '/usr/lib/'])).toEqual({
      ok: true,
      lines: ['/usr', '/usr'],
    })
    expect(dirnameLines(['missing/path.txt'])).toEqual({
      ok: true,
      lines: ['missing'],
    })
    expect(dirnameLines(['projects/code-racer.txt', 'about.txt'])).toEqual({
      ok: true,
      lines: ['projects', '.'],
    })
    expect(dirnameLines(['--', '-foo'])).toEqual({
      ok: true,
      lines: ['.'],
    })
    expect(dirnameLines(['--', '/a/b'])).toEqual({
      ok: true,
      lines: ['/a'],
    })
  })

  it('rejects a missing operand and unknown flags', () => {
    expect(dirnameLines([])).toEqual({
      ok: false,
      lines: ['dirname: missing operand'],
    })
    expect(dirnameLines(['--'])).toEqual({
      ok: false,
      lines: ['dirname: missing operand'],
    })
    expect(dirnameLines(['-x', '/a/b'])).toEqual({
      ok: false,
      lines: ["dirname: invalid option -- 'x'"],
    })
    expect(dirnameLines(['-z', '/a/b'])).toEqual({
      ok: false,
      lines: ["dirname: invalid option -- 'z'"],
    })
    expect(dirnameLines(['/a/b', '-x'])).toEqual({
      ok: false,
      lines: ["dirname: invalid option -- 'x'"],
    })
    expect(dirnameLines(['--', '-z'])).toEqual({
      ok: true,
      lines: ['.'],
    })
  })
})
