export type HistoryExpansion =
  | { kind: 'none' }
  | { kind: 'expanded'; line: string }
  | { kind: 'error'; message: string }

// Whole-line designators only. !! is the previous command. !n is entry n,
// using the same 1-based numbers formatHistory prints. Anything else that
// starts with ! is a failed designator and must not run.
export function expandHistory(
  line: string,
  history: readonly string[],
): HistoryExpansion {
  const designator = line.trim()
  if (!designator.startsWith('!')) {
    return { kind: 'none' }
  }

  if (designator === '!!') {
    const previous = history.at(-1)
    if (previous === undefined) {
      return { kind: 'error', message: '!!: event not found' }
    }
    return { kind: 'expanded', line: previous }
  }

  const indexText = designator.slice(1)
  const index = Number(indexText)
  const entry = history[index - 1]
  if (
    !/^\d+$/.test(indexText) ||
    !Number.isSafeInteger(index) ||
    entry === undefined
  ) {
    return { kind: 'error', message: `${designator}: event not found` }
  }

  return { kind: 'expanded', line: entry }
}
