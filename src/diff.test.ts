import { describe, expect, it } from 'vitest'
import {
  classicDiff,
  diffEdits,
  diffLines,
  filesEqual,
  unifiedDiff,
  UNIFIED_CONTEXT,
} from './diff.ts'
import { catLines } from './filesystem.ts'

const about = catLines(['about.txt']).lines
const resume = catLines(['resume.txt']).lines

describe('diffEdits', () => {
  it('marks identical lines as equal and prefers a deletion on a tie', () => {
    expect(diffEdits(['a', 'b'], ['a', 'b'])).toEqual([
      { kind: 'equal', left: 'a', right: 'a' },
      { kind: 'equal', left: 'b', right: 'b' },
    ])
    expect(diffEdits(['a', 'b'], ['b', 'a'])).toEqual([
      { kind: 'delete', left: 'a' },
      { kind: 'equal', left: 'b', right: 'b' },
      { kind: 'insert', right: 'a' },
    ])
    expect(diffEdits([], ['x'])).toEqual([{ kind: 'insert', right: 'x' }])
    expect(diffEdits(['x'], [])).toEqual([{ kind: 'delete', left: 'x' }])
    expect(diffEdits([], [])).toEqual([])
  })

  it('treats lines that differ only by case as equal when ignoreCase is set', () => {
    expect(diffEdits(['Hello'], ['hello'], true)).toEqual([
      { kind: 'equal', left: 'Hello', right: 'hello' },
    ])
    expect(filesEqual(['Hello'], ['hello'])).toBe(false)
    expect(filesEqual(['Hello'], ['hello'], true)).toBe(true)
    expect(filesEqual(['Hello'], ['hello', 'x'], true)).toBe(false)
  })
})

describe('classicDiff', () => {
  it('prints nothing for identical files and classic hunks otherwise', () => {
    expect(classicDiff(['a', 'b'], ['a', 'b'])).toEqual([])
    expect(classicDiff(['alpha', 'bravo', 'charlie', 'delta'], [
      'alpha',
      'BRAVO',
      'charlie',
      'echo',
      'delta',
    ])).toEqual(['2c2', '< bravo', '---', '> BRAVO', '3a4', '> echo'])
    expect(classicDiff(['alpha', 'bravo', 'charlie'], ['alpha', 'charlie'])).toEqual(
      ['2d1', '< bravo'],
    )
    expect(classicDiff(['alpha', 'charlie'], ['alpha', 'bravo', 'charlie'])).toEqual(
      ['1a2', '> bravo'],
    )
    expect(classicDiff([], ['alpha', 'bravo', 'charlie'])).toEqual([
      '0a1,3',
      '> alpha',
      '> bravo',
      '> charlie',
    ])
    expect(classicDiff(['alpha', 'bravo', 'charlie'], [])).toEqual([
      '1,3d0',
      '< alpha',
      '< bravo',
      '< charlie',
    ])
    expect(classicDiff(['a', 'b', 'c'], ['b', 'c'])).toEqual(['1d0', '< a'])
    expect(classicDiff(['a', 'b', 'c'], ['a', 'b'])).toEqual(['3d2', '< c'])
    expect(classicDiff(['a', 'b'], ['b', 'a'])).toEqual([
      '1d0',
      '< a',
      '2a2',
      '> a',
    ])
    expect(classicDiff(['a', 'b', 'c'], ['a', 'x', 'y', 'z', 'c'])).toEqual([
      '2c2,4',
      '< b',
      '---',
      '> x',
      '> y',
      '> z',
    ])
  })

  it('ignores case when asked and still prints the original lines', () => {
    expect(classicDiff(['Hello', 'Keep'], ['hello', 'Change'], true)).toEqual([
      '2c2',
      '< Keep',
      '---',
      '> Change',
    ])
    expect(classicDiff(['Hello'], ['hello'], true)).toEqual([])
  })
})

describe('unifiedDiff', () => {
  it('prints unified headers, context, and merged hunks', () => {
    expect(UNIFIED_CONTEXT).toBe(3)
    expect(unifiedDiff('a', 'b', ['same'], ['same'])).toEqual([])
    expect(
      unifiedDiff(
        'LEFT',
        'RIGHT',
        ['alpha', 'bravo', 'charlie', 'delta'],
        ['alpha', 'BRAVO', 'charlie', 'echo', 'delta'],
      ),
    ).toEqual([
      '--- LEFT',
      '+++ RIGHT',
      '@@ -1,4 +1,5 @@',
      ' alpha',
      '-bravo',
      '+BRAVO',
      ' charlie',
      '+echo',
      ' delta',
    ])
    expect(
      unifiedDiff('LEFT', 'RIGHT', ['alpha', 'bravo', 'charlie'], [
        'alpha',
        'charlie',
      ]),
    ).toEqual([
      '--- LEFT',
      '+++ RIGHT',
      '@@ -1,3 +1,2 @@',
      ' alpha',
      '-bravo',
      ' charlie',
    ])
    expect(unifiedDiff('LEFT', 'RIGHT', [], ['alpha', 'bravo', 'charlie'])).toEqual(
      [
        '--- LEFT',
        '+++ RIGHT',
        '@@ -0,0 +1,3 @@',
        '+alpha',
        '+bravo',
        '+charlie',
      ],
    )
    expect(unifiedDiff('LEFT', 'RIGHT', ['alpha', 'bravo', 'charlie'], [])).toEqual(
      [
        '--- LEFT',
        '+++ RIGHT',
        '@@ -1,3 +0,0 @@',
        '-alpha',
        '-bravo',
        '-charlie',
      ],
    )
    expect(
      unifiedDiff(
        'LEFT',
        'RIGHT',
        ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10'],
        ['X1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'X10'],
      ),
    ).toEqual([
      '--- LEFT',
      '+++ RIGHT',
      '@@ -1,4 +1,4 @@',
      '-L1',
      '+X1',
      ' L2',
      ' L3',
      ' L4',
      '@@ -7,4 +7,4 @@',
      ' L7',
      ' L8',
      ' L9',
      '-L10',
      '+X10',
    ])
    expect(
      unifiedDiff(
        'LEFT',
        'RIGHT',
        ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10', 'L11'],
        ['X1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'X8', 'L9', 'L10', 'L11'],
      ),
    ).toEqual([
      '--- LEFT',
      '+++ RIGHT',
      '@@ -1,11 +1,11 @@',
      '-L1',
      '+X1',
      ' L2',
      ' L3',
      ' L4',
      ' L5',
      ' L6',
      ' L7',
      '-L8',
      '+X8',
      ' L9',
      ' L10',
      ' L11',
    ])
  })

  it('prints FILE1 context lines when -i treats a case change as equal', () => {
    expect(
      unifiedDiff('LEFT', 'RIGHT', ['Hello', 'Keep'], ['hello', 'Change'], true),
    ).toEqual([
      '--- LEFT',
      '+++ RIGHT',
      '@@ -1,2 +1,2 @@',
      ' Hello',
      '-Keep',
      '+Change',
    ])
  })
})

describe('diffLines', () => {
  it('compares virtual files and honours -u, -q, -i, and clustered flags', () => {
    expect(diffLines(['about.txt', 'about.txt'])).toEqual({
      ok: true,
      lines: [],
    })
    expect(diffLines(['about.txt', 'resume.txt'])).toEqual({
      ok: true,
      lines: classicDiff(about, resume),
    })
    expect(diffLines(['-u', 'about.txt', 'resume.txt'])).toEqual({
      ok: true,
      lines: unifiedDiff('about.txt', 'resume.txt', about, resume),
    })
    expect(diffLines(['-q', 'about.txt', 'resume.txt'])).toEqual({
      ok: true,
      lines: ['Files about.txt and resume.txt differ'],
    })
    expect(diffLines(['-q', 'about.txt', 'about.txt'])).toEqual({
      ok: true,
      lines: [],
    })
    expect(diffLines(['-qi', 'about.txt', 'about.txt']).lines).toEqual([])
    expect(diffLines(['-ui', 'about.txt', 'resume.txt']).lines).toEqual(
      unifiedDiff('about.txt', 'resume.txt', about, resume, true),
    )
    expect(diffLines(['about.txt', 'resume.txt', '-u']).lines).toEqual(
      unifiedDiff('about.txt', 'resume.txt', about, resume),
    )
    expect(diffLines(['--', 'about.txt', 'resume.txt']).lines).toEqual(
      classicDiff(about, resume),
    )
    expect(diffLines(['../about.txt', '../about.txt'], 'projects')).toEqual({
      ok: true,
      lines: [],
    })
  })

  it('reports missing operands, extra operands, bad paths, and unknown flags', () => {
    expect(diffLines([])).toEqual({
      ok: false,
      lines: ['diff: missing operand'],
    })
    expect(diffLines(['about.txt'])).toEqual({
      ok: false,
      lines: ['diff: missing operand'],
    })
    expect(diffLines(['about.txt', 'resume.txt', 'about.txt'])).toEqual({
      ok: false,
      lines: ['diff: too many arguments'],
    })
    expect(diffLines(['-x', 'about.txt', 'resume.txt'])).toEqual({
      ok: false,
      lines: ["diff: invalid option -- 'x'"],
    })
    expect(diffLines(['-uqz', 'about.txt', 'resume.txt'])).toEqual({
      ok: false,
      lines: ["diff: invalid option -- 'z'"],
    })
    expect(diffLines(['nope', 'about.txt'])).toEqual({
      ok: false,
      lines: ['diff: nope: No such file or directory'],
    })
    expect(diffLines(['about.txt', 'projects'])).toEqual({
      ok: false,
      lines: ['diff: projects: Is a directory'],
    })
    expect(diffLines(['projects', 'missing'])).toEqual({
      ok: false,
      lines: [
        'diff: projects: Is a directory',
        'diff: missing: No such file or directory',
      ],
    })
    expect(diffLines(['about.txt/', 'resume.txt'])).toEqual({
      ok: false,
      lines: ['diff: about.txt/: Not a directory'],
    })
  })
})
