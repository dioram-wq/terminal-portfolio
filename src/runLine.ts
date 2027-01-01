import { basenameLines } from './basename.ts'
import { calLines } from './cal.ts'
import { commLines } from './comm.ts'
import { COMMANDS, parseCommand } from './commandParser.ts'
import { dateLines } from './date.ts'
import { uptimeLines } from './uptime.ts'
import { diffLines } from './diff.ts'
import { dirnameLines } from './dirname.ts'
import { realpathLines } from './realpath.ts'
import { idInfo, idLines } from './id.ts'
import { hostnameLines } from './hostname.ts'
import { typeLines } from './type.ts'
import { unameInfo, unameLines } from './uname.ts'
import { whichLines } from './which.ts'
import { seqLines } from './seq.ts'
import { duLines } from './du.ts'
import { statLines } from './stat.ts'
import { manCommand } from './manual.ts'
import {
  aboutText,
  catLines,
  changeDirectory,
  findLines,
  headLines,
  lsLines,
  projectsText,
  pwdLines,
  resumeText,
  grepLines,
  sortLines,
  uniqLines,
  nlLines,
  revLines,
  tacLines,
  cutLines,
  foldLines,
  pasteLines,
  trLines,
  tailLines,
  treeLines,
  wcLines,
} from './filesystem.ts'
import { formatHistory } from './history.ts'
import { neofetchCard } from './neofetch.ts'
import {
  pipelineSyntaxError,
  runPipeline,
  splitPipeline,
} from './pipeline.ts'
import { DEFAULT_THEME, themeCommand, type ThemeName } from './theme.ts'

// The prompt shows this name, as in visitor@portfolio.
export const shellUser = 'visitor'
export const shellName = 'portfolio'

export type ScrollbackEntry =
  | { kind: 'echo'; line: string; cwd: string }
  | { kind: 'output'; line: string }
  | { kind: 'card'; logo: readonly string[]; info: readonly string[] }

type LineEffect =
  | { kind: 'append'; entries: ScrollbackEntry[] }
  | { kind: 'clear' }

type Produced = {
  ok: boolean
  lines: readonly string[]
  card: { logo: readonly string[]; info: readonly string[] } | null
  cwd: string
  theme: ThemeName
  clear: boolean
}

function output(lines: readonly string[]): ScrollbackEntry[] {
  return lines.map((line): ScrollbackEntry => ({ kind: 'output', line }))
}

function helpLines(): string[] {
  const width = COMMANDS.reduce(
    (longest, command) => Math.max(longest, command.name.length),
    0,
  )

  return COMMANDS.map(
    (command) => `${command.name.padEnd(width)}  ${command.description}`,
  )
}

function done(
  lines: readonly string[],
  cwd: string,
  theme: ThemeName,
  ok = true,
): Produced {
  return { ok, lines, card: null, cwd, theme, clear: false }
}

// input is null when the command is not reading a pipe. Text filters use it
// only when they have no path. cd and theme report a new cwd or theme, and
// the caller applies that only when the command is the whole line.
function runCommand(
  name: string,
  args: readonly string[],
  cwd: string,
  history: readonly string[],
  theme: ThemeName,
  input: readonly string[] | null,
  piped: boolean,
): Produced {
  if (name === 'clear') {
    return { ok: true, lines: [], card: null, cwd, theme, clear: true }
  }
  if (name === 'help') {
    return done(helpLines(), cwd, theme)
  }
  if (name === 'about') {
    return done(aboutText(), cwd, theme)
  }
  if (name === 'projects') {
    return done(projectsText(), cwd, theme)
  }
  if (name === 'resume') {
    return done(resumeText(), cwd, theme)
  }
  if (name === 'ls') {
    const result = lsLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'cat') {
    const result = catLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'head') {
    const result = headLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'tail') {
    const result = tailLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'wc') {
    const result = wcLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'grep') {
    const result = grepLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'sort') {
    const result = sortLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'uniq') {
    const result = uniqLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'nl') {
    const result = nlLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'rev') {
    const result = revLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'tac') {
    const result = tacLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'cut') {
    const result = cutLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'tr') {
    const result = trLines(args, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'seq') {
    const result = seqLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'fold') {
    const result = foldLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'paste') {
    const result = pasteLines(args, cwd, input)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'diff') {
    const result = diffLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'comm') {
    const result = commLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'stat') {
    const result = statLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'du') {
    const result = duLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'basename') {
    const result = basenameLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'dirname') {
    const result = dirnameLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'realpath') {
    const result = realpathLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'which') {
    const result = whichLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'type') {
    const result = typeLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'find') {
    const result = findLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'cd') {
    const next = changeDirectory(cwd, args)
    return done(next.lines, next.cwd, theme, next.lines.length === 0)
  }
  if (name === 'pwd') {
    return done(pwdLines(cwd), cwd, theme)
  }
  if (name === 'tree') {
    const result = treeLines(args, cwd)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'history') {
    return done(formatHistory(history), cwd, theme)
  }
  if (name === 'whoami') {
    return done([shellUser], cwd, theme)
  }
  if (name === 'id') {
    const result = idLines(args, {
      ...idInfo,
      user: shellUser,
      group: shellUser,
    })
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'hostname') {
    const result = hostnameLines(args, shellName)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'uname') {
    const result = unameLines(args, { ...unameInfo, nodename: shellName })
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'echo') {
    return done([args.join(' ')], cwd, theme)
  }
  if (name === 'date') {
    const result = dateLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'uptime') {
    const result = uptimeLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'cal') {
    const result = calLines(args)
    return done(result.lines, cwd, theme, result.ok)
  }
  if (name === 'theme') {
    const next = themeCommand(args, theme)
    const ok = next.lines.every((line) => !line.startsWith('theme: '))
    return done(next.lines, cwd, next.theme, ok)
  }
  if (name === 'man') {
    const lines = manCommand(args)
    const ok = lines.every((line) => !line.startsWith('man: '))
    return done(lines, cwd, theme, ok)
  }
  if (name === 'neofetch') {
    const card = neofetchCard(theme, shellUser, shellName)
    if (piped) {
      return done([...card.logo, ...card.info], cwd, theme)
    }
    return { ok: true, lines: [], card, cwd, theme, clear: false }
  }
  return done([`${name}: coming soon`], cwd, theme, false)
}

function entriesFor(echo: ScrollbackEntry, ran: Produced): ScrollbackEntry[] {
  if (ran.card) {
    return [echo, { kind: 'card', logo: ran.card.logo, info: ran.card.info }]
  }
  return [echo, ...output(ran.lines)]
}

function effectFor(
  line: string,
  cwd: string,
  history: readonly string[],
  theme: ThemeName,
): { effect: LineEffect; cwd: string; theme: ThemeName } {
  const echo: ScrollbackEntry = { kind: 'echo', line, cwd }

  if (line.includes('|')) {
    const split = splitPipeline(line)
    if (!split.ok) {
      return {
        effect: {
          kind: 'append',
          entries: [echo, { kind: 'output', line: split.message }],
        },
        cwd,
        theme,
      }
    }

    const pipeline = runPipeline(split.stages, (stage, input) => {
      const parsed = parseCommand(stage)
      if (parsed.kind === 'empty') {
        return { ok: false, lines: [pipelineSyntaxError] }
      }
      if (parsed.kind === 'unknown') {
        return { ok: false, lines: [`command not found: ${parsed.name}`] }
      }
      const ran = runCommand(
        parsed.name,
        parsed.args,
        cwd,
        history,
        theme,
        input,
        true,
      )
      if (ran.clear) {
        return { ok: true, lines: [] }
      }
      return { ok: ran.ok, lines: ran.lines }
    })

    return {
      effect: {
        kind: 'append',
        entries: [echo, ...output(pipeline.lines)],
      },
      cwd,
      theme,
    }
  }

  const parsed = parseCommand(line)

  switch (parsed.kind) {
    case 'empty':
      return { effect: { kind: 'append', entries: [echo] }, cwd, theme }
    case 'unknown':
      return {
        effect: {
          kind: 'append',
          entries: [
            echo,
            { kind: 'output', line: `command not found: ${parsed.name}` },
          ],
        },
        cwd,
        theme,
      }
    case 'command': {
      const ran = runCommand(
        parsed.name,
        parsed.args,
        cwd,
        history,
        theme,
        null,
        false,
      )
      if (ran.clear) {
        return { effect: { kind: 'clear' }, cwd, theme }
      }
      return {
        effect: { kind: 'append', entries: entriesFor(echo, ran) },
        cwd: ran.cwd,
        theme: ran.theme,
      }
    }
  }
}

export function runLine(
  line: string,
  cwd = '',
  history: readonly string[] = [],
  theme: ThemeName = DEFAULT_THEME,
): ScrollbackEntry[] {
  const resolved = effectFor(line, cwd, history, theme)
  return resolved.effect.kind === 'clear' ? [] : resolved.effect.entries
}

export function applyLine(
  log: readonly ScrollbackEntry[],
  line: string,
  cwd = '',
  history: readonly string[] = [],
  theme: ThemeName = DEFAULT_THEME,
): ScrollbackEntry[] {
  const resolved = effectFor(line, cwd, history, theme)
  return resolved.effect.kind === 'clear'
    ? []
    : [...log, ...resolved.effect.entries]
}

export function cwdAfter(line: string, cwd = ''): string {
  return effectFor(line, cwd, [], DEFAULT_THEME).cwd
}

export function themeAfter(
  line: string,
  theme: ThemeName = DEFAULT_THEME,
): ThemeName {
  return effectFor(line, '', [], theme).theme
}

export function themeToStore(
  line: string,
  theme: ThemeName = DEFAULT_THEME,
): ThemeName | null {
  const parsed = parseCommand(line)
  if (parsed.kind !== 'command' || parsed.name !== 'theme') {
    return null
  }

  const next = themeCommand(parsed.args, theme)
  return next.persist ? next.theme : null
}
