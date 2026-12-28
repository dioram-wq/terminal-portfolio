import { describe, expect, it } from 'vitest'
import { lexicalAbsolutePath, resolveExistingPath } from './filesystem.ts'
import { realpathLines } from './realpath.ts'

describe('resolveExistingPath', () => {
  it('returns the canonical absolute path of an existing file or directory', () => {
    expect(resolveExistingPath('.')).toEqual({ ok: true, absolute: '/' })
    expect(resolveExistingPath('/')).toEqual({ ok: true, absolute: '/' })
    expect(resolveExistingPath('~')).toEqual({ ok: true, absolute: '/' })
    expect(resolveExistingPath('about.txt')).toEqual({
      ok: true,
      absolute: '/about.txt',
    })
    expect(resolveExistingPath('projects')).toEqual({
      ok: true,
      absolute: '/projects',
    })
    expect(resolveExistingPath('projects/')).toEqual({
      ok: true,
      absolute: '/projects',
    })
    expect(resolveExistingPath('projects/code-racer.txt')).toEqual({
      ok: true,
      absolute: '/projects/code-racer.txt',
    })
    expect(resolveExistingPath('.', 'projects')).toEqual({
      ok: true,
      absolute: '/projects',
    })
    expect(resolveExistingPath('..', 'projects')).toEqual({
      ok: true,
      absolute: '/',
    })
    expect(resolveExistingPath('../about.txt', 'projects')).toEqual({
      ok: true,
      absolute: '/about.txt',
    })
    expect(resolveExistingPath('~/resume.txt', 'projects')).toEqual({
      ok: true,
      absolute: '/resume.txt',
    })
    expect(resolveExistingPath('/about.txt', 'projects')).toEqual({
      ok: true,
      absolute: '/about.txt',
    })
    expect(resolveExistingPath('projects/../about.txt')).toEqual({
      ok: true,
      absolute: '/about.txt',
    })
    expect(resolveExistingPath('./about.txt')).toEqual({
      ok: true,
      absolute: '/about.txt',
    })
  })

  it('reports a missing path and a walk through a file', () => {
    expect(resolveExistingPath('nope')).toEqual({
      ok: false,
      reason: 'missing',
    })
    expect(resolveExistingPath('about.txt/extra')).toEqual({
      ok: false,
      reason: 'not_directory',
    })
    expect(resolveExistingPath('about.txt/')).toEqual({
      ok: false,
      reason: 'not_directory',
    })
    expect(resolveExistingPath('projects/missing.txt')).toEqual({
      ok: false,
      reason: 'missing',
    })
  })
})

describe('lexicalAbsolutePath', () => {
  it('collapses ., .., and repeated slashes without checking existence', () => {
    expect(lexicalAbsolutePath('.')).toBe('/')
    expect(lexicalAbsolutePath('..')).toBe('/')
    expect(lexicalAbsolutePath('/')).toBe('/')
    expect(lexicalAbsolutePath('~')).toBe('/')
    expect(lexicalAbsolutePath('missing/path.txt')).toBe('/missing/path.txt')
    expect(lexicalAbsolutePath('foo/../bar')).toBe('/bar')
    expect(lexicalAbsolutePath('foo//bar/./baz')).toBe('/foo/bar/baz')
    expect(lexicalAbsolutePath('../gone', 'projects')).toBe('/gone')
    expect(lexicalAbsolutePath('.', 'projects')).toBe('/projects')
    expect(lexicalAbsolutePath('..', 'projects')).toBe('/')
    expect(lexicalAbsolutePath('../../x', 'projects')).toBe('/x')
    expect(lexicalAbsolutePath('~/missing.txt', 'projects')).toBe(
      '/missing.txt',
    )
    expect(lexicalAbsolutePath('/missing.txt', 'projects')).toBe('/missing.txt')
    expect(lexicalAbsolutePath('about.txt/')).toBe('/about.txt')
  })
})

describe('realpathLines', () => {
  it('prints the resolved absolute path of each existing operand', () => {
    expect(realpathLines(['about.txt'])).toEqual({
      ok: true,
      lines: ['/about.txt'],
    })
    expect(realpathLines(['.'])).toEqual({
      ok: true,
      lines: ['/'],
    })
    expect(realpathLines(['.'], 'projects')).toEqual({
      ok: true,
      lines: ['/projects'],
    })
    expect(realpathLines(['code-racer.txt'], 'projects')).toEqual({
      ok: true,
      lines: ['/projects/code-racer.txt'],
    })
    expect(realpathLines(['about.txt', 'resume.txt'])).toEqual({
      ok: true,
      lines: ['/about.txt', '/resume.txt'],
    })
    expect(realpathLines(['--', 'about.txt'])).toEqual({
      ok: true,
      lines: ['/about.txt'],
    })
  })

  it('resolves a missing path with -m and still canonicalizes an existing one', () => {
    expect(realpathLines(['-m', 'missing/path.txt'])).toEqual({
      ok: true,
      lines: ['/missing/path.txt'],
    })
    expect(realpathLines(['-m', 'foo/../bar'])).toEqual({
      ok: true,
      lines: ['/bar'],
    })
    expect(realpathLines(['-m', 'about.txt'])).toEqual({
      ok: true,
      lines: ['/about.txt'],
    })
    expect(realpathLines(['-mm', '../gone'], 'projects')).toEqual({
      ok: true,
      lines: ['/gone'],
    })
    expect(realpathLines(['-m', '--', '-missing'])).toEqual({
      ok: true,
      lines: ['/-missing'],
    })
  })

  it('keeps going after a missing path and reports each error', () => {
    expect(realpathLines(['about.txt', 'nope', 'resume.txt'])).toEqual({
      ok: false,
      lines: [
        '/about.txt',
        'realpath: nope: No such file or directory',
        '/resume.txt',
      ],
    })
    expect(realpathLines(['about.txt/extra'])).toEqual({
      ok: false,
      lines: ['realpath: about.txt/extra: Not a directory'],
    })
  })

  it('rejects a missing operand and unknown flags', () => {
    expect(realpathLines([])).toEqual({
      ok: false,
      lines: ['realpath: missing operand'],
    })
    expect(realpathLines(['-m'])).toEqual({
      ok: false,
      lines: ['realpath: missing operand'],
    })
    expect(realpathLines(['--'])).toEqual({
      ok: false,
      lines: ['realpath: missing operand'],
    })
    expect(realpathLines(['-x', 'about.txt'])).toEqual({
      ok: false,
      lines: ["realpath: invalid option -- 'x'"],
    })
    expect(realpathLines(['-mz', 'about.txt'])).toEqual({
      ok: false,
      lines: ["realpath: invalid option -- 'z'"],
    })
    expect(realpathLines(['about.txt', '-x'])).toEqual({
      ok: false,
      lines: ["realpath: invalid option -- 'x'"],
    })
    expect(realpathLines(['--', '-m'])).toEqual({
      ok: false,
      lines: ['realpath: -m: No such file or directory'],
    })
  })
})
