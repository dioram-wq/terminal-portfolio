import { describe, expect, it } from 'vitest'
import { baseName, basenameLines } from './basename.ts'

describe('baseName', () => {
  it('prints the last component and strips trailing slashes', () => {
    expect(baseName('')).toBe('')
    expect(baseName('/')).toBe('/')
    expect(baseName('//')).toBe('/')
    expect(baseName('///')).toBe('/')
    expect(baseName('.')).toBe('.')
    expect(baseName('..')).toBe('..')
    expect(baseName('foo')).toBe('foo')
    expect(baseName('foo/')).toBe('foo')
    expect(baseName('foo//')).toBe('foo')
    expect(baseName('/foo')).toBe('foo')
    expect(baseName('/foo/')).toBe('foo')
    expect(baseName('/foo/bar')).toBe('bar')
    expect(baseName('/foo/bar/')).toBe('bar')
    expect(baseName('foo/bar')).toBe('bar')
    expect(baseName('foo//bar')).toBe('bar')
    expect(baseName('/usr/local/')).toBe('local')
    expect(baseName('a/b/c')).toBe('c')
    expect(baseName('~/projects/code-racer.txt')).toBe('code-racer.txt')
    expect(baseName('about.txt')).toBe('about.txt')
    expect(baseName('projects/code-racer.txt')).toBe('code-racer.txt')
    expect(baseName('//usr/bin')).toBe('bin')
    expect(baseName('foo/.')).toBe('.')
    expect(baseName('foo/..')).toBe('..')
    expect(baseName('-')).toBe('-')
  })

  it('removes a matching suffix unless it is the whole name', () => {
    expect(baseName('include/stdio.h', '.h')).toBe('stdio')
    expect(baseName('include/stdio.h', 'stdio.h')).toBe('stdio.h')
    expect(baseName('.h', '.h')).toBe('.h')
    expect(baseName('foo.txt', '.txt')).toBe('foo')
    expect(baseName('foo.txt', 'txt')).toBe('foo.')
    expect(baseName('foo.txt', '.TXT')).toBe('foo.txt')
    expect(baseName('foo.txt', '.md')).toBe('foo.txt')
    expect(baseName('/foo/bar.txt/', '.txt')).toBe('bar')
    expect(baseName('foo.txt', '')).toBe('foo.txt')
    expect(baseName('bar.txt', 'bar.txt')).toBe('bar.txt')
  })
})

describe('basenameLines', () => {
  it('prints one path, an optional suffix, and several names with -a or -s', () => {
    expect(basenameLines(['/usr/bin/sort'])).toEqual({
      ok: true,
      lines: ['sort'],
    })
    expect(basenameLines(['include/stdio.h', '.h'])).toEqual({
      ok: true,
      lines: ['stdio'],
    })
    expect(basenameLines(['projects/code-racer.txt'])).toEqual({
      ok: true,
      lines: ['code-racer.txt'],
    })
    expect(basenameLines(['missing/path.txt'])).toEqual({
      ok: true,
      lines: ['path.txt'],
    })
    expect(basenameLines(['-a', '/usr/bin', '/usr/lib'])).toEqual({
      ok: true,
      lines: ['bin', 'lib'],
    })
    expect(basenameLines(['-a', 'include/stdio.h', '.h'])).toEqual({
      ok: true,
      lines: ['stdio.h', '.h'],
    })
    expect(
      basenameLines(['-a', '-s', '.h', 'include/stdio.h', 'include/stdlib.h']),
    ).toEqual({
      ok: true,
      lines: ['stdio', 'stdlib'],
    })
    expect(
      basenameLines(['-s', '.h', 'include/stdio.h', 'include/stdlib.h']),
    ).toEqual({
      ok: true,
      lines: ['stdio', 'stdlib'],
    })
    expect(basenameLines(['-s.h', 'include/stdio.h'])).toEqual({
      ok: true,
      lines: ['stdio'],
    })
    expect(basenameLines(['-as', '.txt', 'a.txt', 'b.txt'])).toEqual({
      ok: true,
      lines: ['a', 'b'],
    })
    expect(basenameLines(['--', '-foo'])).toEqual({
      ok: true,
      lines: ['-foo'],
    })
    expect(basenameLines(['foo.txt', '-a']).lines).toEqual(['foo.txt'])
    expect(basenameLines(['-aa', '/usr/bin']).lines).toEqual(['bin'])
  })

  it('rejects a missing operand, extra operands, and bad flags', () => {
    expect(basenameLines([])).toEqual({
      ok: false,
      lines: ['basename: missing operand'],
    })
    expect(basenameLines(['-a'])).toEqual({
      ok: false,
      lines: ['basename: missing operand'],
    })
    expect(basenameLines(['-s', '.h'])).toEqual({
      ok: false,
      lines: ['basename: missing operand'],
    })
    expect(basenameLines(['--'])).toEqual({
      ok: false,
      lines: ['basename: missing operand'],
    })
    expect(basenameLines(['a', 'b', 'c'])).toEqual({
      ok: false,
      lines: ["basename: extra operand 'c'"],
    })
    expect(basenameLines(['-x', '/a/b'])).toEqual({
      ok: false,
      lines: ["basename: invalid option -- 'x'"],
    })
    expect(basenameLines(['-az', '/a/b'])).toEqual({
      ok: false,
      lines: ["basename: invalid option -- 'z'"],
    })
    expect(basenameLines(['-s'])).toEqual({
      ok: false,
      lines: ["basename: option requires an argument -- 's'"],
    })
    expect(basenameLines(['-a', '-s'])).toEqual({
      ok: false,
      lines: ["basename: option requires an argument -- 's'"],
    })
    expect(basenameLines(['--', '-a'])).toEqual({
      ok: true,
      lines: ['-a'],
    })
  })
})
