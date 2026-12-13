export type LineSegment =
  | { kind: 'text'; text: string }
  | { kind: 'link'; url: string }

// Sentence punctuation and closers that wrap a URL in prose. A final "." or
// ")" stays outside the address, as in "See https://example.com." The line's
// characters are otherwise unchanged. This is used only when drawing a line.
const TRAILING_PUNCTUATION = new Set([
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
  ')',
  "'",
  '"',
  '>',
])

function urlLength(raw: string): number {
  let end = raw.length
  while (end > 0 && TRAILING_PUNCTUATION.has(raw[end - 1] ?? '')) {
    end -= 1
  }
  return end
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/[^/?#\s]+/.test(value)
}

export function splitLinkSegments(line: string): readonly LineSegment[] {
  const segments: LineSegment[] = []
  let cursor = 0

  for (const match of line.matchAll(/https?:\/\/[^\s]+/g)) {
    const raw = match[0]
    const start = match.index
    if (start === undefined) {
      continue
    }

    const url = raw.slice(0, urlLength(raw))
    if (!isHttpUrl(url)) {
      continue
    }

    if (start > cursor) {
      segments.push({ kind: 'text', text: line.slice(cursor, start) })
    }
    segments.push({ kind: 'link', url })
    cursor = start + url.length
  }

  if (cursor < line.length) {
    segments.push({ kind: 'text', text: line.slice(cursor) })
  }

  if (segments.length === 0) {
    return [{ kind: 'text', text: line }]
  }

  return segments
}
