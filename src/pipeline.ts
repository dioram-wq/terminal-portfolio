// A pipeline is stages separated by |. They run left to right. Each stage's
// printed lines become the next stage's input. A stage that is only whitespace,
// including a leading or trailing |, is a syntax error.

export const pipelineSyntaxError = "syntax error near '|'"

export type PipelineSplit =
  | { ok: true; stages: readonly string[] }
  | { ok: false; message: string }

export function splitPipeline(line: string): PipelineSplit {
  const stages = line.split('|').map((stage) => stage.trim())
  if (stages.some((stage) => stage === '')) {
    return { ok: false, message: pipelineSyntaxError }
  }

  return { ok: true, stages }
}

export type StageResult = {
  ok: boolean
  lines: readonly string[]
}

// The first stage receives null instead of input. A failed stage's lines are
// the pipeline result, and later stages do not run.
export function runPipeline(
  stages: readonly string[],
  runStage: (stage: string, input: readonly string[] | null) => StageResult,
): StageResult {
  let input: readonly string[] | null = null
  let lines: readonly string[] = []

  for (const stage of stages) {
    const result = runStage(stage, input)
    if (!result.ok) {
      return { ok: false, lines: result.lines }
    }
    lines = result.lines
    input = result.lines
  }

  return { ok: true, lines }
}
