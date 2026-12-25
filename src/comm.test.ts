import { describe, expect, it } from 'vitest'
import { commColumns, commLines } from './comm.ts'
import { catLines } from './filesystem.ts'

const about = catLines(['about.txt']).lines
const resume = catLines(['resume.txt']).lines

const left = ['alpha', 'bravo', 'charlie', 'delta']
const right = ['bravo', 'charlie', 'echo']

describe('commColumns', () => {
  it('prints three tab-separated columns for unique and common lines', () => {
    expect(commColumns(left, right)).toEqual([
      'alpha',
      '\t\tbravo',
      '\t\tcharlie',
      'delta',
      '\techo',
    ])
    expect(commColumns(['a', 'b'], ['a', 'b'])).toEqual(['\t\ta', '\t\tb'])
    expect(commColumns([], [])).toEqual([])
    expect(commColumns(['only'], [])).toEqual(['only'])
    expect(commColumns([], ['only'])).toEqual(['\tonly'])
  })

  it('keeps duplicate lines in merge order', () => {
    expect(commColumns(['a', 'a', 'b'], ['a', 'b', 'b'])).toEqual([
      '\t\ta',
      'a',
      '\t\tb',
      '\tb',
    ])
  })

  it('suppresses columns with -1, -2, and -3 and keeps remaining tabs', () => {
    expect(
      commColumns(left, right, {
        showFirst: false,
        showSecond: true,
        showCommon: true,
        ignoreCase: false,
      }),
    ).toEqual(['\tbravo', '\tcharlie', 'echo'])
    expect(
      commColumns(left, right, {
        showFirst: true,
        showSecond: false,
        showCommon: true,
        ignoreCase: false,
      }),
    ).toEqual(['alpha', '\tbravo', '\tcharlie', 'delta'])
    expect(
      commColumns(left, right, {
        showFirst: true,
        showSecond: true,
        showCommon: false,
        ignoreCase: false,
      }),
    ).toEqual(['alpha', 'delta', '\techo'])
    expect(
      commColumns(left, right, {
        showFirst: false,
        showSecond: false,
        showCommon: true,
        ignoreCase: false,
      }),
    ).toEqual(['bravo', 'charlie'])
    expect(
      commColumns(left, right, {
        showFirst: true,
        showSecond: false,
        showCommon: false,
        ignoreCase: false,
      }),
    ).toEqual(['alpha', 'delta'])
    expect(
      commColumns(left, right, {
        showFirst: false,
        showSecond: true,
        showCommon: false,
        ignoreCase: false,
      }),
    ).toEqual(['echo'])
    expect(
      commColumns(left, right, {
        showFirst: false,
        showSecond: false,
        showCommon: false,
        ignoreCase: false,
      }),
    ).toEqual([])
  })

  it('treats lines that differ only by case as equal when ignoreCase is set', () => {
    expect(commColumns(['Hello', 'Keep'], ['hello', 'Next'])).toEqual([
      'Hello',
      'Keep',
      '\thello',
      '\tNext',
    ])
    expect(
      commColumns(['Hello', 'Keep'], ['hello', 'Next'], {
        showFirst: true,
        showSecond: true,
        showCommon: true,
        ignoreCase: true,
      }),
    ).toEqual(['\t\tHello', 'Keep', '\tNext'])
    expect(
      commColumns(['Hello'], ['hello'], {
        showFirst: false,
        showSecond: false,
        showCommon: true,
        ignoreCase: true,
      }),
    ).toEqual(['Hello'])
  })
})

describe('commLines', () => {
  it('compares virtual files and honours column flags, -i, and clustered flags', () => {
    expect(commLines(['about.txt', 'about.txt'])).toEqual({
      ok: true,
      lines: commColumns(about, about),
    })
    expect(commLines(['about.txt', 'resume.txt'])).toEqual({
      ok: true,
      lines: commColumns(about, resume),
    })
    expect(commLines(['-12', 'about.txt', 'about.txt']).lines).toEqual(
      commColumns(about, about, {
        showFirst: false,
        showSecond: false,
        showCommon: true,
        ignoreCase: false,
      }),
    )
    expect(commLines(['-23', 'about.txt', 'resume.txt']).lines).toEqual(
      commColumns(about, resume, {
        showFirst: true,
        showSecond: false,
        showCommon: false,
        ignoreCase: false,
      }),
    )
    expect(commLines(['-123', 'about.txt', 'resume.txt']).lines).toEqual([])
    expect(commLines(['-12i', 'about.txt', 'about.txt']).lines).toEqual(
      commColumns(about, about, {
        showFirst: false,
        showSecond: false,
        showCommon: true,
        ignoreCase: true,
      }),
    )
    expect(commLines(['about.txt', 'resume.txt', '-3']).lines).toEqual(
      commColumns(about, resume, {
        showFirst: true,
        showSecond: true,
        showCommon: false,
        ignoreCase: false,
      }),
    )
    expect(commLines(['--', 'about.txt', 'resume.txt']).lines).toEqual(
      commColumns(about, resume),
    )
    expect(commLines(['../about.txt', '../about.txt'], 'projects')).toEqual({
      ok: true,
      lines: commColumns(about, about),
    })
  })

  it('reports missing operands, extra operands, bad paths, and unknown flags', () => {
    expect(commLines([])).toEqual({
      ok: false,
      lines: ['comm: missing operand'],
    })
    expect(commLines(['about.txt'])).toEqual({
      ok: false,
      lines: ['comm: missing operand'],
    })
    expect(commLines(['about.txt', 'resume.txt', 'about.txt'])).toEqual({
      ok: false,
      lines: ['comm: too many arguments'],
    })
    expect(commLines(['-x', 'about.txt', 'resume.txt'])).toEqual({
      ok: false,
      lines: ["comm: invalid option -- 'x'"],
    })
    expect(commLines(['-12z', 'about.txt', 'resume.txt'])).toEqual({
      ok: false,
      lines: ["comm: invalid option -- 'z'"],
    })
    expect(commLines(['nope', 'about.txt'])).toEqual({
      ok: false,
      lines: ['comm: nope: No such file or directory'],
    })
    expect(commLines(['about.txt', 'projects'])).toEqual({
      ok: false,
      lines: ['comm: projects: Is a directory'],
    })
    expect(commLines(['projects', 'missing'])).toEqual({
      ok: false,
      lines: [
        'comm: projects: Is a directory',
        'comm: missing: No such file or directory',
      ],
    })
    expect(commLines(['about.txt/', 'resume.txt'])).toEqual({
      ok: false,
      lines: ['comm: about.txt/: Not a directory'],
    })
  })
})
