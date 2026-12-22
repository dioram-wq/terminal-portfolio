// seq prints an integer sequence. FIRST and INCREMENT default to 1. A step
// that moves away from LAST prints nothing. -w pads to the width of the FIRST
// and LAST operands, matching seq -w, and -s joins the numbers with SEP.
// seq does not read a file or a pipe. A range longer than the cap is an error
// so a visitor cannot freeze the tab.

export const MAX_SEQ_ITEMS = 1000

export type SeqOutput = {
  ok: boolean
  lines: readonly string[]
}

type SeqRequest = {
  first: number
  increment: number
  last: number
  firstText: string
  lastText: string
  equalWidth: boolean
  separator: string | null
}

function invalidOption(flag: string): string {
  return `seq: invalid option -- '${flag}'`
}

function isIntegerToken(value: string): boolean {
  return /^[+-]?\d+$/.test(value)
}

function parseInteger(
  value: string,
): { ok: true; value: number } | { ok: false; message: string } {
  if (!isIntegerToken(value)) {
    return { ok: false, message: `seq: invalid integer: '${value}'` }
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) {
    return { ok: false, message: `seq: invalid integer: '${value}'` }
  }

  return { ok: true, value: parsed === 0 ? 0 : parsed }
}

function operandWidth(text: string): number {
  return text.startsWith('+') ? text.length - 1 : text.length
}

function formatNumber(value: number, width: number | null): string {
  if (width === null) {
    return String(value)
  }

  const negative = value < 0
  const digits = String(Math.abs(value))
  if (negative) {
    return `-${digits.padStart(Math.max(width - 1, 0), '0')}`
  }
  return digits.padStart(width, '0')
}

function parseSeqArgs(
  args: readonly string[],
): { ok: true; request: SeqRequest } | { ok: false; message: string } {
  let equalWidth = false
  let separator: string | null = null
  let optionsDone = false
  const operands: string[] = []

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? ''

    if (!optionsDone && arg === '--') {
      optionsDone = true
      continue
    }

    // Negative numbers are operands, so -1 is not a flag cluster.
    if (
      !optionsDone &&
      operands.length === 0 &&
      arg.startsWith('-') &&
      arg.length > 1 &&
      !isIntegerToken(arg)
    ) {
      for (let offset = 1; offset < arg.length; offset += 1) {
        const flag = arg[offset] ?? ''
        if (flag === 'w') {
          equalWidth = true
          continue
        }
        if (flag === 's') {
          const attached = arg.slice(offset + 1)
          if (attached !== '') {
            separator = attached
            break
          }
          const next = args[index + 1]
          if (next === undefined) {
            return {
              ok: false,
              message: "seq: option requires an argument -- 's'",
            }
          }
          separator = next
          index += 1
          break
        }
        return { ok: false, message: invalidOption(flag) }
      }
      continue
    }

    operands.push(arg)
  }

  if (operands.length === 0) {
    return { ok: false, message: 'seq: missing operand' }
  }
  if (operands.length > 3) {
    return { ok: false, message: `seq: extra operand '${operands[3]}'` }
  }

  const parsed = operands.map((operand) => parseInteger(operand))
  for (const item of parsed) {
    if (!item.ok) {
      return item
    }
  }

  const values = parsed.map((item) => (item.ok ? item.value : 0))
  let first = 1
  let increment = 1
  let last = values[0] ?? 1
  let firstText = '1'
  let lastText = operands[0] ?? '1'

  if (operands.length === 2) {
    first = values[0] ?? 1
    last = values[1] ?? 1
    firstText = operands[0] ?? '1'
    lastText = operands[1] ?? '1'
  } else if (operands.length === 3) {
    first = values[0] ?? 1
    increment = values[1] ?? 1
    last = values[2] ?? 1
    firstText = operands[0] ?? '1'
    lastText = operands[2] ?? '1'
  }

  if (increment === 0) {
    return {
      ok: false,
      message: `seq: increment must not be 0: '${operands[1]}'`,
    }
  }

  return {
    ok: true,
    request: {
      first,
      increment,
      last,
      firstText,
      lastText,
      equalWidth,
      separator,
    },
  }
}

function inRange(value: number, increment: number, last: number): boolean {
  return increment > 0 ? value <= last : value >= last
}

function sequenceValues(
  first: number,
  increment: number,
  last: number,
): { ok: true; values: number[] } | { ok: false; message: string } {
  const values: number[] = []
  let current = first

  while (inRange(current, increment, last)) {
    if (values.length >= MAX_SEQ_ITEMS) {
      return {
        ok: false,
        message: `seq: output exceeds ${MAX_SEQ_ITEMS} numbers`,
      }
    }
    values.push(current)
    const next = current + increment
    if (increment > 0 ? next <= current : next >= current) {
      break
    }
    current = next
  }

  return { ok: true, values }
}

export function seqLines(args: readonly string[]): SeqOutput {
  const parsed = parseSeqArgs(args)
  if (!parsed.ok) {
    return { ok: false, lines: [parsed.message] }
  }

  const { request } = parsed
  const sequence = sequenceValues(
    request.first,
    request.increment,
    request.last,
  )
  if (!sequence.ok) {
    return { ok: false, lines: [sequence.message] }
  }

  const width = request.equalWidth
    ? Math.max(operandWidth(request.firstText), operandWidth(request.lastText))
    : null
  const printed = sequence.values.map((value) => formatNumber(value, width))

  if (printed.length === 0) {
    return { ok: true, lines: [] }
  }

  if (request.separator !== null) {
    return { ok: true, lines: [printed.join(request.separator)] }
  }

  return { ok: true, lines: printed }
}
