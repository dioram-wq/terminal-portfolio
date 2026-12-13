import { describe, expect, it } from 'vitest'
import { splitLinkSegments, type LineSegment } from './linkify.ts'

function joined(segments: readonly LineSegment[]): string {
  return segments
    .map((segment) => (segment.kind === 'text' ? segment.text : segment.url))
    .join('')
}

describe('splitLinkSegments', () => {
  it('returns plain text as one text segment', () => {
    const line = 'projects are listed with a description'
    expect(splitLinkSegments(line)).toEqual([{ kind: 'text', text: line }])
    expect(joined(splitLinkSegments(line))).toBe(line)
  })

  it('splits one http or https URL out of a line', () => {
    expect(
      splitLinkSegments('https://github.com/dioram-wq/code-racer'),
    ).toEqual([{ kind: 'link', url: 'https://github.com/dioram-wq/code-racer' }])

    const line = 'repo http://example.com/item now'
    expect(splitLinkSegments(line)).toEqual([
      { kind: 'text', text: 'repo ' },
      { kind: 'link', url: 'http://example.com/item' },
      { kind: 'text', text: ' now' },
    ])
    expect(joined(splitLinkSegments(line))).toBe(line)
  })

  it('splits several URLs on one line', () => {
    const line = 'https://example.com/a and http://example.org/b'
    expect(splitLinkSegments(line)).toEqual([
      { kind: 'link', url: 'https://example.com/a' },
      { kind: 'text', text: ' and ' },
      { kind: 'link', url: 'http://example.org/b' },
    ])
    expect(joined(splitLinkSegments(line))).toBe(line)
  })

  it('leaves trailing punctuation outside the URL', () => {
    const dotted = 'See https://example.com/docs.'
    expect(splitLinkSegments(dotted)).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', url: 'https://example.com/docs' },
      { kind: 'text', text: '.' },
    ])
    expect(joined(splitLinkSegments(dotted))).toBe(dotted)

    const wrapped = '(https://example.com/docs)'
    expect(splitLinkSegments(wrapped)).toEqual([
      { kind: 'text', text: '(' },
      { kind: 'link', url: 'https://example.com/docs' },
      { kind: 'text', text: ')' },
    ])
    expect(joined(splitLinkSegments(wrapped))).toBe(wrapped)

    const both = 'Go to https://example.com/docs).'
    expect(splitLinkSegments(both)).toEqual([
      { kind: 'text', text: 'Go to ' },
      { kind: 'link', url: 'https://example.com/docs' },
      { kind: 'text', text: ').' },
    ])
    expect(joined(splitLinkSegments(both))).toBe(both)

    const query = 'See https://example.com/search?q=rust.'
    expect(splitLinkSegments(query)).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', url: 'https://example.com/search?q=rust' },
      { kind: 'text', text: '.' },
    ])
    expect(joined(splitLinkSegments(query))).toBe(query)
  })
})
