import { describe, expect, it } from 'vitest'
import {
  pipelineSyntaxError,
  runPipeline,
  splitPipeline,
} from './pipeline.ts'

describe('splitPipeline', () => {
  it('splits a line into trimmed stages', () => {
    expect(splitPipeline('cat about.txt | grep -i toronto')).toEqual({
      ok: true,
      stages: ['cat about.txt', 'grep -i toronto'],
    })
    expect(splitPipeline('  ls  |  wc -l  ')).toEqual({
      ok: true,
      stages: ['ls', 'wc -l'],
    })
    expect(splitPipeline('cat resume.txt | sort | uniq -c')).toEqual({
      ok: true,
      stages: ['cat resume.txt', 'sort', 'uniq -c'],
    })
    expect(splitPipeline('ls|wc')).toEqual({
      ok: true,
      stages: ['ls', 'wc'],
    })
  })

  it('rejects an empty stage', () => {
    for (const line of ['ls |', '| wc', 'ls | | wc', 'ls||wc', '|', ' | ']) {
      expect(splitPipeline(line)).toEqual({
        ok: false,
        message: pipelineSyntaxError,
      })
    }
  })
})

describe('runPipeline', () => {
  it('feeds each stage the previous stage lines', () => {
    const result = runPipeline(['a', 'b', 'c'], (stage, input) => ({
      ok: true,
      lines: input === null ? [stage] : [...input, stage],
    }))

    expect(result).toEqual({ ok: true, lines: ['a', 'b', 'c'] })
  })

  it('stops at the first failed stage and does not run the rest', () => {
    const seen: string[] = []
    const result = runPipeline(['a', 'b', 'c'], (stage) => {
      seen.push(stage)
      if (stage === 'b') {
        return { ok: false, lines: ['b failed'] }
      }
      return { ok: true, lines: [stage] }
    })

    expect(seen).toEqual(['a', 'b'])
    expect(result).toEqual({ ok: false, lines: ['b failed'] })
  })

  it('passes null into the first stage and an empty list into a later one', () => {
    const inputs: Array<readonly string[] | null> = []
    runPipeline(['first', 'second'], (_stage, input) => {
      inputs.push(input)
      return { ok: true, lines: [] }
    })

    expect(inputs).toEqual([null, []])
  })
})
