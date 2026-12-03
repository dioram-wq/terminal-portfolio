import { describe, expect, it } from 'vitest'
import { expandHistory } from './expandHistory.ts'

describe('expandHistory', () => {
  it('leaves ordinary lines alone', () => {
    const history = ['help', 'echo hi!']

    expect(expandHistory('', history)).toEqual({ kind: 'none' })
    expect(expandHistory('   ', history)).toEqual({ kind: 'none' })
    expect(expandHistory('help', history)).toEqual({ kind: 'none' })
    expect(expandHistory('echo !!', history)).toEqual({ kind: 'none' })
    expect(expandHistory('echo hi!', history)).toEqual({ kind: 'none' })
    expect(history).toEqual(['help', 'echo hi!'])
  })

  it('expands !! to the previous command', () => {
    expect(expandHistory('!!', ['help', '  echo hello  '])).toEqual({
      kind: 'expanded',
      line: '  echo hello  ',
    })
    expect(expandHistory('  !!  ', ['pwd'])).toEqual({
      kind: 'expanded',
      line: 'pwd',
    })
  })

  it('expands !n with the same 1-based numbers history prints', () => {
    const history = ['help', 'about', 'echo one']

    expect(expandHistory('!1', history)).toEqual({
      kind: 'expanded',
      line: 'help',
    })
    expect(expandHistory('!2', history)).toEqual({
      kind: 'expanded',
      line: 'about',
    })
    expect(expandHistory('!03', history)).toEqual({
      kind: 'expanded',
      line: 'echo one',
    })
    expect(expandHistory('  !2  ', history)).toEqual({
      kind: 'expanded',
      line: 'about',
    })
    expect(history).toEqual(['help', 'about', 'echo one'])
  })

  it('reports !! when history is empty', () => {
    expect(expandHistory('!!', [])).toEqual({
      kind: 'error',
      message: '!!: event not found',
    })
    expect(expandHistory('  !! ', [])).toEqual({
      kind: 'error',
      message: '!!: event not found',
    })
  })

  it('reports an out-of-range entry', () => {
    const history = ['help', 'about']

    expect(expandHistory('!5', history)).toEqual({
      kind: 'error',
      message: '!5: event not found',
    })
    expect(expandHistory('!0', history)).toEqual({
      kind: 'error',
      message: '!0: event not found',
    })
    expect(expandHistory('!00', history)).toEqual({
      kind: 'error',
      message: '!00: event not found',
    })
    expect(expandHistory('!3', history)).toEqual({
      kind: 'error',
      message: '!3: event not found',
    })
    expect(expandHistory('!9007199254740993', history)).toEqual({
      kind: 'error',
      message: '!9007199254740993: event not found',
    })
    expect(history).toEqual(['help', 'about'])
  })

  it('reports a non-numeric designator', () => {
    const history = ['help']

    expect(expandHistory('!foo', history)).toEqual({
      kind: 'error',
      message: '!foo: event not found',
    })
    expect(expandHistory('!', history)).toEqual({
      kind: 'error',
      message: '!: event not found',
    })
    expect(expandHistory('!-1', history)).toEqual({
      kind: 'error',
      message: '!-1: event not found',
    })
    expect(expandHistory('!1a', history)).toEqual({
      kind: 'error',
      message: '!1a: event not found',
    })
    expect(expandHistory('! 1', history)).toEqual({
      kind: 'error',
      message: '! 1: event not found',
    })
    expect(expandHistory('!! extra', history)).toEqual({
      kind: 'error',
      message: '!! extra: event not found',
    })
    expect(history).toEqual(['help'])
  })
})
