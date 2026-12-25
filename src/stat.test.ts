import { describe, expect, it } from 'vitest'
import { catLines, inspectPath } from './filesystem.ts'
import {
  formatStat,
  statLines,
  utf8ByteLength,
  wordCount,
} from './stat.ts'

const about = catLines(['about.txt']).lines
const resume = catLines(['resume.txt']).lines

function fileBlock(path: string, lines: readonly string[]): string[] {
  return formatStat({
    kind: 'file',
    path,
    bytes: utf8ByteLength(lines),
    lines: lines.length,
    words: wordCount(lines),
  })
}

function directoryBlock(path: string, entries: number): string[] {
  return formatStat({ kind: 'directory', path, entries })
}

describe('utf8ByteLength', () => {
  it('counts UTF-8 bytes and a newline after each stored line', () => {
    expect(utf8ByteLength([])).toBe(0)
    expect(utf8ByteLength(['abc'])).toBe(4)
    expect(utf8ByteLength(['ab', 'c'])).toBe(5)
    expect(utf8ByteLength(['é'])).toBe(3)
    expect(utf8ByteLength(about)).toBe(
      about.reduce(
        (total, line) => total + new TextEncoder().encode(line).byteLength + 1,
        0,
      ),
    )
  })
})

describe('wordCount', () => {
  it('counts whitespace-separated words the same way wc does', () => {
    expect(wordCount([])).toBe(0)
    expect(wordCount([''])).toBe(0)
    expect(wordCount(['one two  three'])).toBe(3)
    expect(wordCount(['one', 'two three'])).toBe(3)
    expect(wordCount(about)).toBe(
      about.reduce(
        (total, line) =>
          total + line.split(/\s+/).filter((word) => word !== '').length,
        0,
      ),
    )
  })
})

describe('formatStat', () => {
  it('prints labeled metadata for a file and a directory', () => {
    expect(
      formatStat({
        kind: 'file',
        path: 'about.txt',
        bytes: 12,
        lines: 2,
        words: 4,
      }),
    ).toEqual([
      'File: about.txt',
      'Type: regular file',
      'Size: 12 bytes',
      'Lines: 2',
      'Words: 4',
      'Access: r--r--r--',
    ])
    expect(
      formatStat({ kind: 'directory', path: 'projects', entries: 4 }),
    ).toEqual([
      'File: projects',
      'Type: directory',
      'Entries: 4',
      'Access: r-xr-xr-x',
    ])
  })

  it('prints one compact line in terse mode', () => {
    expect(
      formatStat(
        {
          kind: 'file',
          path: 'about.txt',
          bytes: 12,
          lines: 2,
          words: 4,
        },
        true,
      ),
    ).toEqual(['about.txt regular file 12 2 4 r--r--r--'])
    expect(
      formatStat({ kind: 'directory', path: 'projects', entries: 4 }, true),
    ).toEqual(['projects directory 4 r-xr-xr-x'])
  })
})

describe('inspectPath', () => {
  it('reports files, directories, and missing paths', () => {
    expect(inspectPath('about.txt')).toEqual({
      ok: true,
      kind: 'file',
      lines: about,
    })
    expect(inspectPath('projects')).toEqual({
      ok: true,
      kind: 'directory',
      entries: 4,
    })
    expect(inspectPath('.')).toEqual({
      ok: true,
      kind: 'directory',
      entries: 3,
    })
    expect(inspectPath('.', 'projects')).toEqual({
      ok: true,
      kind: 'directory',
      entries: 4,
    })
    expect(inspectPath('nope')).toEqual({ ok: false, reason: 'missing' })
    expect(inspectPath('about.txt/')).toEqual({
      ok: false,
      reason: 'not_directory',
    })
  })
})

describe('statLines', () => {
  it('prints metadata for a regular file and a directory', () => {
    expect(statLines(['about.txt'])).toEqual({
      ok: true,
      lines: fileBlock('about.txt', about),
    })
    expect(statLines(['resume.txt'])).toEqual({
      ok: true,
      lines: fileBlock('resume.txt', resume),
    })
    expect(statLines(['projects'])).toEqual({
      ok: true,
      lines: directoryBlock('projects', 4),
    })
    expect(statLines(['projects/'])).toEqual({
      ok: true,
      lines: directoryBlock('projects/', 4),
    })
    expect(statLines(['.'])).toEqual({
      ok: true,
      lines: directoryBlock('.', 3),
    })
    expect(statLines(['~'])).toEqual({
      ok: true,
      lines: directoryBlock('~', 3),
    })
    expect(statLines(['/'])).toEqual({
      ok: true,
      lines: directoryBlock('/', 3),
    })
  })

  it('resolves relative paths from the root and from ~/projects', () => {
    expect(statLines(['about.txt'], '')).toEqual({
      ok: true,
      lines: fileBlock('about.txt', about),
    })
    expect(statLines(['~/about.txt'])).toEqual({
      ok: true,
      lines: fileBlock('~/about.txt', about),
    })
    expect(statLines(['../about.txt'], 'projects')).toEqual({
      ok: true,
      lines: fileBlock('../about.txt', about),
    })
    expect(statLines(['.'], 'projects')).toEqual({
      ok: true,
      lines: directoryBlock('.', 4),
    })
    expect(statLines(['code-racer.txt'], 'projects')).toEqual({
      ok: true,
      lines: fileBlock(
        'code-racer.txt',
        catLines(['code-racer.txt'], 'projects').lines,
      ),
    })
    expect(statLines(['~/projects'], 'projects')).toEqual({
      ok: true,
      lines: directoryBlock('~/projects', 4),
    })
    expect(statLines(['/resume.txt'], 'projects')).toEqual({
      ok: true,
      lines: fileBlock('/resume.txt', resume),
    })
  })

  it('prints each path, separated by a blank line, and honours -t', () => {
    expect(statLines(['about.txt', 'projects', 'resume.txt'])).toEqual({
      ok: true,
      lines: [
        ...fileBlock('about.txt', about),
        '',
        ...directoryBlock('projects', 4),
        '',
        ...fileBlock('resume.txt', resume),
      ],
    })
    expect(statLines(['-t', 'about.txt'])).toEqual({
      ok: true,
      lines: formatStat(
        {
          kind: 'file',
          path: 'about.txt',
          bytes: utf8ByteLength(about),
          lines: about.length,
          words: wordCount(about),
        },
        true,
      ),
    })
    expect(statLines(['-t', 'about.txt', 'projects'])).toEqual({
      ok: true,
      lines: [
        ...formatStat(
          {
            kind: 'file',
            path: 'about.txt',
            bytes: utf8ByteLength(about),
            lines: about.length,
            words: wordCount(about),
          },
          true,
        ),
        ...formatStat({ kind: 'directory', path: 'projects', entries: 4 }, true),
      ],
    })
    expect(statLines(['about.txt', '-t']).lines).toEqual(
      statLines(['-t', 'about.txt']).lines,
    )
    expect(statLines(['-tt', 'projects']).lines).toEqual(
      statLines(['-t', 'projects']).lines,
    )
    expect(statLines(['--', 'about.txt']).lines).toEqual(
      statLines(['about.txt']).lines,
    )
  })

  it('reports missing operands, missing paths, and unknown flags', () => {
    expect(statLines([])).toEqual({
      ok: false,
      lines: ['stat: missing operand'],
    })
    expect(statLines(['-t'])).toEqual({
      ok: false,
      lines: ['stat: missing operand'],
    })
    expect(statLines(['--'])).toEqual({
      ok: false,
      lines: ['stat: missing operand'],
    })
    expect(statLines(['-x', 'about.txt'])).toEqual({
      ok: false,
      lines: ["stat: invalid option -- 'x'"],
    })
    expect(statLines(['-tz', 'about.txt'])).toEqual({
      ok: false,
      lines: ["stat: invalid option -- 'z'"],
    })
    expect(statLines(['about.txt', '-l'])).toEqual({
      ok: false,
      lines: ["stat: invalid option -- 'l'"],
    })
    expect(statLines(['nope'])).toEqual({
      ok: false,
      lines: ['stat: nope: No such file or directory'],
    })
    expect(statLines(['--', '-t'])).toEqual({
      ok: false,
      lines: ['stat: -t: No such file or directory'],
    })
    expect(statLines(['about.txt/'])).toEqual({
      ok: false,
      lines: ['stat: about.txt/: Not a directory'],
    })
    expect(statLines(['about.txt/extra'])).toEqual({
      ok: false,
      lines: ['stat: about.txt/extra: Not a directory'],
    })
    expect(statLines(['about.txt', 'nope', 'projects'])).toEqual({
      ok: false,
      lines: [
        ...fileBlock('about.txt', about),
        '',
        'stat: nope: No such file or directory',
        '',
        ...directoryBlock('projects', 4),
      ],
    })
    expect(statLines(['-t', 'about.txt', 'nope'])).toEqual({
      ok: false,
      lines: [
        ...formatStat(
          {
            kind: 'file',
            path: 'about.txt',
            bytes: utf8ByteLength(about),
            lines: about.length,
            words: wordCount(about),
          },
          true,
        ),
        'stat: nope: No such file or directory',
      ],
    })
  })
})
