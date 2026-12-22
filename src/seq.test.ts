import { describe, expect, it } from 'vitest'
import { MAX_SEQ_ITEMS, seqLines } from './seq.ts'

describe('seqLines', () => {
  it('prints one, two, and three operand sequences', () => {
    expect(seqLines(['5'])).toEqual({
      ok: true,
      lines: ['1', '2', '3', '4', '5'],
    })
    expect(seqLines(['2', '5'])).toEqual({
      ok: true,
      lines: ['2', '3', '4', '5'],
    })
    expect(seqLines(['1', '2', '9'])).toEqual({
      ok: true,
      lines: ['1', '3', '5', '7', '9'],
    })
    expect(seqLines(['5', '-1', '1'])).toEqual({
      ok: true,
      lines: ['5', '4', '3', '2', '1'],
    })
    expect(seqLines(['1', '1'])).toEqual({ ok: true, lines: ['1'] })
    expect(seqLines(['3', '3'])).toEqual({ ok: true, lines: ['3'] })
    expect(seqLines(['1', '2', '8'])).toEqual({
      ok: true,
      lines: ['1', '3', '5', '7'],
    })
    expect(seqLines(['-3', '-1'])).toEqual({
      ok: true,
      lines: ['-3', '-2', '-1'],
    })
    expect(seqLines(['-5', '2', '5'])).toEqual({
      ok: true,
      lines: ['-5', '-3', '-1', '1', '3', '5'],
    })
    expect(seqLines(['+5'])).toEqual(seqLines(['5']))
    expect(seqLines(['01', '03'])).toEqual({
      ok: true,
      lines: ['1', '2', '3'],
    })
    expect(seqLines(['--', '-5', '-1'])).toEqual({
      ok: true,
      lines: ['-5', '-4', '-3', '-2', '-1'],
    })
  })

  it('prints nothing when the step moves away from LAST', () => {
    expect(seqLines(['5', '1'])).toEqual({ ok: true, lines: [] })
    expect(seqLines(['1', '-1', '5'])).toEqual({ ok: true, lines: [] })
    expect(seqLines(['0'])).toEqual({ ok: true, lines: [] })
    expect(seqLines(['-5'])).toEqual({ ok: true, lines: [] })
    expect(seqLines(['1', '3', '1'])).toEqual({ ok: true, lines: ['1'] })
    expect(seqLines(['5', '1', '1'])).toEqual({ ok: true, lines: [] })
    expect(seqLines(['-1', '1', '-3'])).toEqual({ ok: true, lines: [] })
  })

  it('pads equal-width numbers and joins with a separator', () => {
    expect(seqLines(['-w', '1', '10'])).toEqual({
      ok: true,
      lines: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'],
    })
    expect(seqLines(['-w', '1', '9']).lines).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
    ])
    expect(seqLines(['-w', '1', '2', '10'])).toEqual({
      ok: true,
      lines: ['01', '03', '05', '07', '09'],
    })
    expect(seqLines(['-w', '-5', '5'])).toEqual({
      ok: true,
      lines: [
        '-5',
        '-4',
        '-3',
        '-2',
        '-1',
        '00',
        '01',
        '02',
        '03',
        '04',
        '05',
      ],
    })
    expect(seqLines(['-w', '-10', '10']).lines.slice(0, 3)).toEqual([
      '-10',
      '-09',
      '-08',
    ])
    expect(seqLines(['-w', '-10', '10']).lines.slice(-3)).toEqual([
      '008',
      '009',
      '010',
    ])
    expect(seqLines(['-w', '5', '-1', '-5'])).toEqual({
      ok: true,
      lines: ['05', '04', '03', '02', '01', '00', '-1', '-2', '-3', '-4', '-5'],
    })
    expect(seqLines(['-w', '-05', '5']).lines[0]).toBe('-05')
    expect(seqLines(['-w', '-05', '5']).lines.at(-1)).toBe('005')
    expect(seqLines(['-w', '010']).lines[0]).toBe('001')
    expect(seqLines(['-s', ',', '1', '5'])).toEqual({
      ok: true,
      lines: ['1,2,3,4,5'],
    })
    expect(seqLines(['-s,', '1', '5'])).toEqual(seqLines(['-s', ',', '1', '5']))
    expect(seqLines(['-w', '-s', ',', '1', '10'])).toEqual({
      ok: true,
      lines: ['01,02,03,04,05,06,07,08,09,10'],
    })
    expect(seqLines(['-ws,', '1', '10'])).toEqual(
      seqLines(['-w', '-s', ',', '1', '10']),
    )
    expect(seqLines(['-s', ',', '5', '1'])).toEqual({ ok: true, lines: [] })
    expect(seqLines(['-s', ',', '3'])).toEqual({
      ok: true,
      lines: ['1,2,3'],
    })
    expect(seqLines(['-s', '--', '1', '3'])).toEqual({
      ok: true,
      lines: ['1--2--3'],
    })
  })

  it('prints at the cap and rejects a longer range', () => {
    const capped = seqLines(['1', String(MAX_SEQ_ITEMS)])
    expect(capped.ok).toBe(true)
    expect(capped.lines).toHaveLength(MAX_SEQ_ITEMS)
    expect(capped.lines[0]).toBe('1')
    expect(capped.lines.at(-1)).toBe(String(MAX_SEQ_ITEMS))

    expect(seqLines(['1', String(MAX_SEQ_ITEMS + 1)])).toEqual({
      ok: false,
      lines: [`seq: output exceeds ${MAX_SEQ_ITEMS} numbers`],
    })
    expect(seqLines([String(MAX_SEQ_ITEMS + 1), '-1', '1'])).toEqual({
      ok: false,
      lines: [`seq: output exceeds ${MAX_SEQ_ITEMS} numbers`],
    })
    expect(seqLines(['1', '2', String(MAX_SEQ_ITEMS * 2)]).ok).toBe(true)
    expect(seqLines(['1', '2', String(MAX_SEQ_ITEMS * 2 + 1)])).toEqual({
      ok: false,
      lines: [`seq: output exceeds ${MAX_SEQ_ITEMS} numbers`],
    })
  })

  it('rejects a missing operand, extra operands, bad numbers, and bad flags', () => {
    expect(seqLines([])).toEqual({
      ok: false,
      lines: ['seq: missing operand'],
    })
    expect(seqLines(['-w'])).toEqual({
      ok: false,
      lines: ['seq: missing operand'],
    })
    expect(seqLines(['1', '2', '3', '4'])).toEqual({
      ok: false,
      lines: ["seq: extra operand '4'"],
    })
    expect(seqLines(['1.5'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '1.5'"],
    })
    expect(seqLines(['1', '2.5', '5'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '2.5'"],
    })
    expect(seqLines(['foo'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: 'foo'"],
    })
    expect(seqLines(['1e2'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '1e2'"],
    })
    expect(seqLines(['-'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '-'"],
    })
    expect(seqLines(['9007199254740993'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '9007199254740993'"],
    })
    expect(seqLines(['1', '0', '5'])).toEqual({
      ok: false,
      lines: ["seq: increment must not be 0: '0'"],
    })
    expect(seqLines(['1', '-0', '5'])).toEqual({
      ok: false,
      lines: ["seq: increment must not be 0: '-0'"],
    })
    expect(seqLines(['-x', '5'])).toEqual({
      ok: false,
      lines: ["seq: invalid option -- 'x'"],
    })
    expect(seqLines(['-wx', '5'])).toEqual({
      ok: false,
      lines: ["seq: invalid option -- 'x'"],
    })
    expect(seqLines(['-s'])).toEqual({
      ok: false,
      lines: ["seq: option requires an argument -- 's'"],
    })
    expect(seqLines(['-w', '-s'])).toEqual({
      ok: false,
      lines: ["seq: option requires an argument -- 's'"],
    })
    expect(seqLines(['--', '-w'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '-w'"],
    })
    expect(seqLines(['1', '-w', '10'])).toEqual({
      ok: false,
      lines: ["seq: invalid integer: '-w'"],
    })
  })
})
