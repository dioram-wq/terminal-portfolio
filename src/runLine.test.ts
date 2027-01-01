import { describe, expect, it } from 'vitest'
import { COMMANDS, KNOWN_COMMANDS } from './commandParser.ts'
import { calendarLines } from './cal.ts'
import { defaultDateFormat, formatDate } from './date.ts'
import { commColumns } from './comm.ts'
import { classicDiff, unifiedDiff } from './diff.ts'
import { duLines } from './du.ts'
import { basenameLines } from './basename.ts'
import { dirnameLines } from './dirname.ts'
import { realpathLines } from './realpath.ts'
import { formatId, idInfo, idLines } from './id.ts'
import { sessionStartedAt, uptimeLines } from './uptime.ts'
import { hostnameLines } from './hostname.ts'
import { typeLines } from './type.ts'
import { unameInfo, unameLines } from './uname.ts'
import { whichLines } from './which.ts'
import { formatStat, utf8ByteLength, wordCount } from './stat.ts'
import { manCommand } from './manual.ts'
import { about, projects, resume } from './content.ts'
import {
  collapseAdjacentLines,
  cutCharacters,
  cutFields,
  DEFAULT_FOLD_WIDTH,
  DEFAULT_PASTE_DELIMITERS,
  foldLine,
  pasteColumns,
  pasteLines,
  pasteSerial,
  nlNumberWidth,
  numberLines,
  parseCutList,
  parseTrSet,
  reverseLineOrder,
  reverseLines,
  squeezeChars,
  translateChars,
  deleteChars,
  type CutSpan,
} from './filesystem.ts'
import { pipelineSyntaxError } from './pipeline.ts'
import { neofetchCard } from './neofetch.ts'
import {
  applyLine,
  cwdAfter,
  runLine,
  shellName,
  shellUser,
  themeAfter,
  themeToStore,
} from './runLine.ts'
import { DEFAULT_THEME, THEME_STORAGE_KEY, type ThemeName } from './theme.ts'

function outputLines(
  line: string,
  cwd = '',
  history: readonly string[] = [],
  theme: ThemeName = DEFAULT_THEME,
): string[] {
  return runLine(line, cwd, history, theme)
    .filter((entry) => entry.kind === 'output')
    .map((entry) => entry.line)
}

describe('runLine', () => {
  it('echoes an empty line and prints no result', () => {
    expect(runLine('')).toEqual([{ kind: 'echo', line: '', cwd: '' }])
  })

  it('echoes a whitespace-only line and prints no result', () => {
    expect(runLine(' \t  \n ')).toEqual([
      { kind: 'echo', line: ' \t  \n ', cwd: '' },
    ])
  })

  it('reports an unknown command', () => {
    expect(runLine('vim -la')).toEqual([
      { kind: 'echo', line: 'vim -la', cwd: '' },
      { kind: 'output', line: 'command not found: vim' },
    ])
  })

  it('keeps the typed line when resume is given extra arguments', () => {
    const entries = runLine('  resume   web  ')
    expect(entries[0]).toEqual({ kind: 'echo', line: '  resume   web  ', cwd: '' })
    expect(entries.length).toBeGreaterThan(1)
    expect(entries.slice(1).every((entry) => entry.kind === 'output')).toBe(
      true,
    )
    expect(
      entries
        .filter((entry) => entry.kind !== 'card')
        .map((entry) => entry.line)
        .join('\n'),
    ).not.toContain('coming soon')
  })

  it('prints the about introduction from local content', () => {
    expect(runLine('about extra')[0]).toEqual({
      kind: 'echo',
      line: 'about extra',
      cwd: '',
    })
    expect(outputLines('about extra')).toEqual([
      about.name,
      about.introduction,
      about.focus,
    ])
    expect(outputLines('about extra').join('\n')).not.toContain('coming soon')
  })

  it('lists every project with its description and GitHub link', () => {
    const entries = runLine('  projects   web  ')
    const lines = entries
      .filter((entry) => entry.kind === 'output')
      .map((entry) => entry.line)
    const width = Math.max(...projects.map((project) => project.name.length))

    expect(entries[0]).toEqual({
      kind: 'echo',
      line: '  projects   web  ',
      cwd: '',
    })
    expect(lines).toEqual(
      projects.flatMap((project) => [
        `${project.name.padEnd(width)}  ${project.description}`,
        `${''.padEnd(width)}  ${project.url}`,
      ]),
    )
    expect(lines.join('\n')).not.toContain('coming soon')
  })

  it('prints education and skills from local content', () => {
    const entries = runLine('resume')
    const lines = outputLines('resume')
    const fromContent = resume.flatMap((section, index) => {
      const block = [
        section.heading,
        ...section.lines.map((line) => `  ${line}`),
      ]
      return index < resume.length - 1 ? [...block, ''] : block
    })

    expect(entries[0]).toEqual({ kind: 'echo', line: 'resume', cwd: '' })
    expect(lines).toEqual(fromContent)
    expect(lines).toEqual([
      'Education',
      '  Toronto Metropolitan University (TMU), Computer Science',
      '  Lighthouse Labs, full-stack web development diploma',
      '',
      'Skills',
      '  JavaScript, TypeScript, and React',
      '  HTML and CSS',
    ])
    expect(lines.some((line) => line.trim() === 'Experience')).toBe(false)
    expect(lines.join('\n')).not.toMatch(/Best Buy|Geek Squad|hardware/i)
    expect(lines.join('\n')).not.toContain('coming soon')
    expect(lines.join('\n')).not.toMatch(/\bGPA\b/i)
    expect(lines.join('\n')).not.toMatch(/\b(?:19|20)\d{2}\b/)
  })

  it('prints the same resume when extra arguments are given', () => {
    expect(outputLines('resume extra')).toEqual(outputLines('resume'))
    expect(runLine('resume extra')[0]).toEqual({
      kind: 'echo',
      line: 'resume extra',
      cwd: '',
    })
  })

  it('indents resume details so long lines can wrap', () => {
    const headings = new Set(resume.map((section) => section.heading))

    for (const line of outputLines('resume')) {
      if (line === '' || headings.has(line)) {
        expect(line).not.toMatch(/^\s/)
        continue
      }
      expect(line.startsWith('  ')).toBe(true)
      expect(line.slice(2)).not.toMatch(/^\s/)
      expect(line.slice(2)).not.toMatch(/\S{24,}/)
    }
  })

  it('lists resume in help with its description', () => {
    const resumeCommand = COMMANDS.find((command) => command.name === 'resume')
    const width = Math.max(...COMMANDS.map((command) => command.name.length))

    expect(resumeCommand?.description).toBe('Show education and skills')
    expect(outputLines('help')).toContain(
      `${'resume'.padEnd(width)}  ${resumeCommand?.description}`,
    )
  })

  it('treats command names as case-sensitive', () => {
    expect(runLine('Help')).toEqual([
      { kind: 'echo', line: 'Help', cwd: '' },
      { kind: 'output', line: 'command not found: Help' },
    ])
  })

  it('lists the virtual root and one file per project', () => {
    expect(runLine('ls')[0]).toEqual({ kind: 'echo', line: 'ls', cwd: '' })
    expect(outputLines('ls')).toEqual([
      'about.txt',
      'projects/',
      'resume.txt',
    ])
    expect(outputLines('ls .')).toEqual(outputLines('ls'))
    expect(outputLines('ls /')).toEqual(outputLines('ls'))
    expect(outputLines('ls ~')).toEqual(outputLines('ls'))
    expect(outputLines('ls projects/..')).toEqual(outputLines('ls'))

    const names = projects.map((project) => `${project.name}.txt`).sort()
    expect(outputLines('ls projects')).toEqual(names)
    expect(outputLines('ls projects/')).toEqual(names)
    expect(outputLines('ls ./projects')).toEqual(names)
  })

  it('prints a file path and reports paths ls cannot use', () => {
    expect(outputLines('ls about.txt')).toEqual(['about.txt'])
    expect(outputLines('ls /resume.txt')).toEqual(['/resume.txt'])
    expect(outputLines('ls nope')).toEqual([
      'ls: nope: No such file or directory',
    ])
    expect(outputLines('ls about.txt/extra')).toEqual([
      'ls: about.txt/extra: Not a directory',
    ])
    expect(outputLines('ls projects about.txt nope')).toEqual([
      'projects:',
      ...projects.map((project) => `${project.name}.txt`).sort(),
      '',
      'about.txt',
      '',
      'ls: nope: No such file or directory',
    ])
  })

  it('prints the same text as about, resume, and projects', () => {
    expect(runLine('cat   about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'cat   about.txt',
      cwd: '',
    })
    expect(outputLines('cat about.txt')).toEqual(outputLines('about'))
    expect(outputLines('cat ~/resume.txt')).toEqual(outputLines('resume'))
    expect(outputLines('cat projects/../about.txt')).toEqual(
      outputLines('about'),
    )
    expect(outputLines('cat about.txt resume.txt')).toEqual([
      ...outputLines('about'),
      ...outputLines('resume'),
    ])

    const listed = outputLines('projects')
    for (const project of projects) {
      const lines = outputLines(`cat projects/${project.name}.txt`)
      const start = listed.indexOf(lines[0])
      expect(lines).toHaveLength(2)
      expect(listed.slice(start, start + 2)).toEqual(lines)
      expect(lines[0]).toContain(project.description)
      expect(lines[1].trim()).toBe(project.url)
    }
  })

  it('reports a missing cat operand, a missing file, and a directory', () => {
    expect(outputLines('cat')).toEqual(['cat: missing operand'])
    expect(outputLines('cat foo')).toEqual([
      'cat: foo: No such file or directory',
    ])
    expect(outputLines('cat projects')).toEqual([
      'cat: projects: Is a directory',
    ])
    expect(outputLines('cat projects/')).toEqual([
      'cat: projects/: Is a directory',
    ])
    expect(outputLines('cat about.txt/')).toEqual([
      'cat: about.txt/: Not a directory',
    ])
    expect(outputLines('cat foo about.txt')).toEqual([
      'cat: foo: No such file or directory',
      ...outputLines('about'),
    ])
  })

  it('lists ls and cat in help and keeps their names case-sensitive', () => {
    const width = Math.max(...COMMANDS.map((command) => command.name.length))
    const lines = outputLines('help')

    for (const name of ['ls', 'cat']) {
      const command = COMMANDS.find((entry) => entry.name === name)
      expect(lines).toContain(`${name.padEnd(width)}  ${command?.description}`)
    }

    expect(outputLines('LS')).toEqual(['command not found: LS'])
    expect(outputLines('CAT')).toEqual(['command not found: CAT'])
  })

  it('lists every known command with its description', () => {
    const entries = runLine('help')
    const lines = entries
      .filter((entry) => entry.kind === 'output')
      .map((entry) => entry.line)

    expect(entries[0]).toEqual({ kind: 'echo', line: 'help', cwd: '' })
    expect(lines.map((line) => line.split(' ')[0])).toEqual(KNOWN_COMMANDS)

    for (const command of COMMANDS) {
      const line = lines.find((text) => text.startsWith(command.name))
      expect(line).toContain(command.description)
    }
  })
})

describe('applyLine', () => {
  it('empties the log on clear and still accepts the next line', () => {
    const filled = applyLine([], 'about')
    expect(filled).toEqual([
      { kind: 'echo', line: 'about', cwd: '' },
      { kind: 'output', line: about.name },
      { kind: 'output', line: about.introduction },
      { kind: 'output', line: about.focus },
    ])

    const cleared = applyLine(filled, '  clear  ')
    expect(cleared).toEqual([])
    expect(applyLine(cleared, 'about')).toEqual(filled)
  })
})

describe('working directory', () => {
  const projectNames = projects.map((project) => `${project.name}.txt`).sort()

  it('prints ~ at the root', () => {
    expect(runLine('pwd')[0]).toEqual({ kind: 'echo', line: 'pwd', cwd: '' })
    expect(outputLines('pwd')).toEqual(['~'])
    expect(outputLines('  pwd  extra')).toEqual(['~'])
    expect(cwdAfter('pwd')).toBe('')
  })

  it('enters projects and resolves ls and cat from there', () => {
    expect(outputLines('cd projects')).toEqual([])
    expect(cwdAfter('cd projects')).toBe('projects')
    expect(runLine('  cd   projects  ')[0]).toEqual({
      kind: 'echo',
      line: '  cd   projects  ',
      cwd: '',
    })
    expect(cwdAfter('  cd   projects  ')).toBe('projects')

    const cwd = 'projects'
    expect(outputLines('pwd', cwd)).toEqual(['~/projects'])
    expect(runLine('pwd', cwd)[0]).toEqual({
      kind: 'echo',
      line: 'pwd',
      cwd: 'projects',
    })
    expect(outputLines('ls', cwd)).toEqual(projectNames)
    expect(outputLines('ls .', cwd)).toEqual(projectNames)
    expect(outputLines('ls ./', cwd)).toEqual(projectNames)
    expect(outputLines('ls ../', cwd)).toEqual(outputLines('ls'))
    expect(outputLines('ls ../../', cwd)).toEqual(outputLines('ls'))
    expect(outputLines('ls /', cwd)).toEqual(outputLines('ls'))
    expect(outputLines('ls ~', cwd)).toEqual(outputLines('ls'))
    expect(outputLines('ls about.txt', cwd)).toEqual([
      'ls: about.txt: No such file or directory',
    ])
    expect(outputLines('ls ../about.txt', cwd)).toEqual(['../about.txt'])

    for (const project of projects) {
      expect(outputLines(`cat ${project.name}.txt`, cwd)).toEqual(
        outputLines(`cat projects/${project.name}.txt`),
      )
    }
    expect(outputLines('cat ../about.txt', cwd)).toEqual(outputLines('about'))
    expect(outputLines('cat ./../about.txt', cwd)).toEqual(outputLines('about'))
    expect(outputLines('cat ~/resume.txt', cwd)).toEqual(outputLines('resume'))
    expect(outputLines('cat /about.txt', cwd)).toEqual(outputLines('about'))
    expect(outputLines('cat missing.txt', cwd)).toEqual([
      'cat: missing.txt: No such file or directory',
    ])
  })

  it('returns home with cd .., cd, cd ~, and an absolute root', () => {
    const cwd = 'projects'
    for (const line of ['cd ..', 'cd', 'cd ~', 'cd ~/', 'cd /', 'cd ../..']) {
      expect(cwdAfter(line, cwd)).toBe('')
      expect(outputLines(line, cwd)).toEqual([])
    }
    expect(outputLines('pwd', cwdAfter('cd ..', cwd))).toEqual(['~'])
  })

  it('stays at the root when cd moves above it', () => {
    expect(cwdAfter('cd ..')).toBe('')
    expect(outputLines('cd ..')).toEqual([])
    expect(outputLines('pwd', cwdAfter('cd ..'))).toEqual(['~'])
    expect(outputLines('ls', cwdAfter('cd ../..'))).toEqual(outputLines('ls'))
  })

  it('canonicalizes dotted, home, and absolute paths', () => {
    expect(cwdAfter('cd /projects')).toBe('projects')
    expect(cwdAfter('cd ~/projects')).toBe('projects')
    expect(cwdAfter('cd ./projects')).toBe('projects')
    expect(cwdAfter('cd projects/')).toBe('projects')
    expect(cwdAfter('cd projects/.')).toBe('projects')
    expect(cwdAfter('cd ./projects/../projects')).toBe('projects')
    expect(cwdAfter('cd ../projects', 'projects')).toBe('projects')
    expect(cwdAfter('cd .', 'projects')).toBe('projects')
    expect(outputLines('pwd', cwdAfter('cd /projects'))).toEqual([
      '~/projects',
    ])
  })

  it('prints a shell error and stays put for a file or a missing path', () => {
    expect(outputLines('cd nope')).toEqual([
      'cd: nope: No such file or directory',
    ])
    expect(cwdAfter('cd nope')).toBe('')
    expect(outputLines('cd about.txt')).toEqual([
      'cd: about.txt: Not a directory',
    ])
    expect(cwdAfter('cd about.txt')).toBe('')
    expect(outputLines('cd about.txt/')).toEqual([
      'cd: about.txt/: Not a directory',
    ])
    expect(outputLines('cd about.txt/extra')).toEqual([
      'cd: about.txt/extra: Not a directory',
    ])
    expect(outputLines('cd missing.txt', 'projects')).toEqual([
      'cd: missing.txt: No such file or directory',
    ])
    expect(cwdAfter('cd missing.txt', 'projects')).toBe('projects')
    expect(outputLines('cd ../about.txt', 'projects')).toEqual([
      'cd: ../about.txt: Not a directory',
    ])
    expect(cwdAfter('cd ../about.txt', 'projects')).toBe('projects')
    expect(outputLines('cd projects extra')).toEqual(['cd: too many arguments'])
    expect(cwdAfter('cd projects extra')).toBe('')
    expect(cwdAfter('cd .. extra', 'projects')).toBe('projects')
  })

  it('keeps the directory across other commands and records it on each echo', () => {
    let cwd = ''
    let log = applyLine([], 'cd projects', cwd)
    cwd = cwdAfter('cd projects', cwd)
    log = applyLine(log, 'pwd', cwd)
    cwd = cwdAfter('pwd', cwd)

    expect(cwd).toBe('projects')
    expect(log).toEqual([
      { kind: 'echo', line: 'cd projects', cwd: '' },
      { kind: 'echo', line: 'pwd', cwd: 'projects' },
      { kind: 'output', line: '~/projects' },
    ])
    expect(cwdAfter('ls', cwd)).toBe('projects')
    expect(cwdAfter('cat missing.txt', cwd)).toBe('projects')
    expect(cwdAfter('help', cwd)).toBe('projects')
    expect(cwdAfter('clear', cwd)).toBe('projects')
    expect(applyLine(log, 'clear', cwd)).toEqual([])
    expect(cwdAfter('cd nope', cwd)).toBe('projects')
  })

  it('lists cd and pwd in help and keeps their names case-sensitive', () => {
    const width = Math.max(...COMMANDS.map((command) => command.name.length))
    const lines = outputLines('help')

    for (const name of ['cd', 'pwd']) {
      const command = COMMANDS.find((entry) => entry.name === name)
      expect(lines).toContain(`${name.padEnd(width)}  ${command?.description}`)
    }

    expect(outputLines('CD')).toEqual(['command not found: CD'])
    expect(outputLines('PWD')).toEqual(['command not found: PWD'])
    expect(cwdAfter('CD')).toBe('')
  })
})

describe('history', () => {
  const session = [
    'help',
    'about',
    'ls',
    'cat about.txt',
    'cd projects',
    'pwd',
    'clear',
    'projects',
    'resume',
    '  history',
  ]

  it('prints previous commands numbered like a shell', () => {
    const entries = runLine('history', 'projects', session)

    expect(entries[0]).toEqual({
      kind: 'echo',
      line: 'history',
      cwd: 'projects',
    })
    expect(outputLines('history', 'projects', session)).toEqual([
      '    1  help',
      '    2  about',
      '    3  ls',
      '    4  cat about.txt',
      '    5  cd projects',
      '    6  pwd',
      '    7  clear',
      '    8  projects',
      '    9  resume',
      '   10    history',
    ])
    expect(outputLines('  history   extra  ', '', ['pwd'])).toEqual([
      '    1  pwd',
    ])
    expect(runLine('  history   extra  ', '', ['pwd'])[0]).toEqual({
      kind: 'echo',
      line: '  history   extra  ',
      cwd: '',
    })
    expect(cwdAfter('history', 'projects')).toBe('projects')
    expect(outputLines('History')).toEqual(['command not found: History'])
  })

  it('prints no numbered lines when the session history is empty', () => {
    expect(runLine('history')).toEqual([
      { kind: 'echo', line: 'history', cwd: '' },
    ])
    expect(outputLines('history', '', [])).toEqual([])
  })

  it('lists history in help and still prints the session after clear', () => {
    const command = COMMANDS.find((entry) => entry.name === 'history')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print previous commands')
    expect(outputLines('help')).toContain(
      `${'history'.padEnd(width)}  ${command?.description}`,
    )

    const filled = applyLine([], 'help', '', [])
    expect(filled.some((entry) => entry.kind === 'output')).toBe(true)

    const cleared = applyLine(filled, 'clear', 'projects', ['help'])
    expect(cleared).toEqual([])

    const shown = applyLine(cleared, 'history', 'projects', ['help', 'clear'])
    expect(shown).toEqual([
      { kind: 'echo', line: 'history', cwd: 'projects' },
      { kind: 'output', line: '    1  help' },
      { kind: 'output', line: '    2  clear' },
    ])
    expect(cwdAfter('clear', 'projects')).toBe('projects')
  })
})

describe('whoami and echo', () => {
  it('prints the prompt user and ignores extra arguments', () => {
    expect(shellUser).toBe('visitor')
    expect(runLine('whoami')[0]).toEqual({
      kind: 'echo',
      line: 'whoami',
      cwd: '',
    })
    expect(outputLines('whoami')).toEqual(['visitor'])
    expect(outputLines('  whoami   extra  ')).toEqual(['visitor'])
    expect(runLine('  whoami   extra  ')[0]).toEqual({
      kind: 'echo',
      line: '  whoami   extra  ',
      cwd: '',
    })
    expect(outputLines('whoami', 'projects')).toEqual(['visitor'])
    expect(cwdAfter('whoami', 'projects')).toBe('projects')
    expect(outputLines('Whoami')).toEqual(['command not found: Whoami'])
    expect(outputLines('whoami').join('\n')).not.toContain('coming soon')
  })

  it('prints arguments joined by single spaces', () => {
    expect(runLine('echo hello world')[0]).toEqual({
      kind: 'echo',
      line: 'echo hello world',
      cwd: '',
    })
    expect(outputLines('echo hello')).toEqual(['hello'])
    expect(outputLines('echo hello world')).toEqual(['hello world'])
    expect(outputLines('  echo   hello    world  ')).toEqual(['hello world'])
    expect(runLine('  echo   hello    world  ')[0]).toEqual({
      kind: 'echo',
      line: '  echo   hello    world  ',
      cwd: '',
    })
    expect(outputLines('echo help')).toEqual(['help'])
    expect(outputLines('echo whoami')).toEqual(['whoami'])
    expect(cwdAfter('echo hello', 'projects')).toBe('projects')
    expect(outputLines('ECHO hi')).toEqual(['command not found: ECHO'])
    expect(outputLines('echo hello world').join('\n')).not.toContain(
      'coming soon',
    )
  })

  it('prints an empty line when echo has no arguments', () => {
    expect(runLine('echo')).toEqual([
      { kind: 'echo', line: 'echo', cwd: '' },
      { kind: 'output', line: '' },
    ])
    expect(outputLines('echo')).toEqual([''])
    expect(outputLines('   echo   ')).toEqual([''])
    expect(runLine('   echo   ')[0]).toEqual({
      kind: 'echo',
      line: '   echo   ',
      cwd: '',
    })
  })

  it('lists whoami and echo in help', () => {
    const width = Math.max(...COMMANDS.map((command) => command.name.length))
    const lines = outputLines('help')

    expect(COMMANDS.find((command) => command.name === 'whoami')?.description).toBe(
      'Print the current user',
    )
    expect(COMMANDS.find((command) => command.name === 'echo')?.description).toBe(
      'Print the arguments',
    )

    for (const name of ['whoami', 'echo'] as const) {
      const command = COMMANDS.find((entry) => entry.name === name)
      expect(lines).toContain(`${name.padEnd(width)}  ${command?.description}`)
    }
  })
})

describe('id', () => {
  const defaultLine = formatId('default', false, {
    ...idInfo,
    user: shellUser,
    group: shellUser,
  })

  it('prints the prompt user and group identity', () => {
    expect(shellUser).toBe('visitor')
    expect(runLine('id')[0]).toEqual({
      kind: 'echo',
      line: 'id',
      cwd: '',
    })
    expect(outputLines('id')).toEqual([defaultLine])
    expect(outputLines('  id  ')).toEqual([defaultLine])
    expect(outputLines('id visitor')).toEqual([defaultLine])
    expect(outputLines('id -u')).toEqual([String(idInfo.uid)])
    expect(outputLines('id -g')).toEqual([String(idInfo.gid)])
    expect(outputLines('id -G')).toEqual([String(idInfo.gid)])
    expect(outputLines('id -un')).toEqual([shellUser])
    expect(outputLines('id -un')).toEqual(outputLines('whoami'))
    expect(outputLines('id -gn')).toEqual([shellUser])
    expect(outputLines('id')).toEqual(
      idLines([], { ...idInfo, user: shellUser, group: shellUser }).lines,
    )
    expect(outputLines('id').join('\n')).not.toContain('coming soon')
    expect(outputLines('ID')).toEqual(['command not found: ID'])
    expect(cwdAfter('id', 'projects')).toBe('projects')
    expect(themeAfter('id', 'amber')).toBe('amber')
    expect(themeToStore('id', 'green')).toBeNull()
  })

  it('feeds id lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('id | tac')).toEqual([defaultLine])
    expect(outputLines('echo hi | id -un')).toEqual([shellUser])
    expect(outputLines('echo hi | id -un')).not.toContain('hi')
    expect(outputLines('id -u | wc -l')).toEqual(['1'])
    expect(outputLines('echo hi | id nosuch | wc -l')).toEqual([
      "id: 'nosuch': no such user",
    ])
    expect(outputLines('id -x | wc -l')).toEqual(["id: invalid option -- 'x'"])
    expect(cwdAfter('echo hi | id', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | id', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | id', 'amber')).toBeNull()
  })

  it('prints a shell error for a bad user, extra operand, or bad flag', () => {
    expect(outputLines('id nosuch')).toEqual(["id: 'nosuch': no such user"])
    expect(outputLines('id visitor extra')).toEqual([
      "id: extra operand 'extra'",
    ])
    expect(outputLines('id -ug')).toEqual([
      'id: cannot print "only" of more than one choice',
    ])
    expect(outputLines('id -n')).toEqual([
      'id: cannot print only names or real IDs in default format',
    ])
    expect(outputLines('id -x')).toEqual(["id: invalid option -- 'x'"])
    expect(cwdAfter('id -x', 'projects')).toBe('projects')
    expect(themeAfter('id -x', 'mono')).toBe('mono')
    expect(themeToStore('id', 'amber')).toBeNull()
    expect(outputLines('id nosuch').join('\n')).not.toContain('coming soon')
  })

  it('lists id in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'id')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print user and group identity')
    expect(outputLines('help')).toContain(
      `${'id'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man id')
    expect(page).toEqual(manCommand(['id']))
    expect(page).toContain('    id — Print user and group identity')
    expect(page).toContain('    id [-ugnG] [user]')
    expect(page.join('\n')).toContain('shown in the prompt')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('hostname', () => {
  it('prints the prompt host name', () => {
    expect(shellName).toBe('portfolio')
    expect(runLine('hostname')[0]).toEqual({
      kind: 'echo',
      line: 'hostname',
      cwd: '',
    })
    expect(outputLines('hostname')).toEqual(['portfolio'])
    expect(outputLines('  hostname  ')).toEqual(['portfolio'])
    expect(outputLines('hostname')).toEqual(
      hostnameLines([], shellName).lines,
    )
    expect(outputLines('hostname').join('\n')).not.toContain('coming soon')
    expect(outputLines('HOSTNAME')).toEqual(['command not found: HOSTNAME'])
    expect(cwdAfter('hostname', 'projects')).toBe('projects')
    expect(themeAfter('hostname', 'amber')).toBe('amber')
    expect(themeToStore('hostname', 'green')).toBeNull()
  })

  it('feeds the host name to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('hostname | tac')).toEqual(['portfolio'])
    expect(outputLines('echo hi | hostname')).toEqual(['portfolio'])
    expect(outputLines('echo hi | hostname')).not.toContain('hi')
    expect(outputLines('hostname | wc -l')).toEqual(['1'])
    expect(outputLines('echo hi | hostname extra | wc -l')).toEqual([
      "hostname: extra operand 'extra'",
    ])
    expect(outputLines('hostname | wc -l')).toEqual(['1'])
    expect(cwdAfter('echo hi | hostname', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | hostname', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | hostname', 'amber')).toBeNull()
  })

  it('prints a shell error for an extra operand or a bad flag', () => {
    expect(outputLines('hostname extra')).toEqual([
      "hostname: extra operand 'extra'",
    ])
    expect(outputLines('hostname -x')).toEqual([
      "hostname: invalid option -- 'x'",
    ])
    expect(cwdAfter('hostname -x', 'projects')).toBe('projects')
    expect(themeAfter('hostname -x', 'mono')).toBe('mono')
    expect(themeToStore('hostname', 'amber')).toBeNull()
    expect(outputLines('hostname extra').join('\n')).not.toContain('coming soon')
  })

  it('lists hostname in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'hostname')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print the host name')
    expect(outputLines('help')).toContain(
      `${'hostname'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man hostname')
    expect(page).toEqual(manCommand(['hostname']))
    expect(page).toContain('    hostname — Print the host name')
    expect(page).toContain('    hostname')
    expect(page.join('\n')).toContain('shown after @ in the prompt')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('uname', () => {
  const allLine = unameLines(['-a'], { ...unameInfo, nodename: shellName })
    .lines[0]

  it('prints the kernel name, and -a prints every field', () => {
    expect(runLine('uname')[0]).toEqual({
      kind: 'echo',
      line: 'uname',
      cwd: '',
    })
    expect(outputLines('uname')).toEqual([unameInfo.kernelName])
    expect(outputLines('  uname   -s  ')).toEqual([unameInfo.kernelName])
    expect(outputLines('uname -a')).toEqual([allLine])
    expect(outputLines('uname -n')).toEqual([shellName])
    expect(outputLines('uname -n')).toEqual(outputLines('hostname'))
    expect(outputLines('uname -r')).toEqual([unameInfo.kernelRelease])
    expect(outputLines('uname -v')).toEqual([unameInfo.kernelVersion])
    expect(outputLines('uname -m')).toEqual([unameInfo.machine])
    expect(outputLines('uname -o')).toEqual([unameInfo.operatingSystem])
    expect(outputLines('uname -nr')).toEqual([
      `${shellName} ${unameInfo.kernelRelease}`,
    ])
    expect(outputLines('uname')).toEqual(
      unameLines([], { ...unameInfo, nodename: shellName }).lines,
    )
    expect(outputLines('uname').join('\n')).not.toContain('coming soon')
    expect(outputLines('UNAME')).toEqual(['command not found: UNAME'])
    expect(cwdAfter('uname', 'projects')).toBe('projects')
    expect(themeAfter('uname -a', 'amber')).toBe('amber')
    expect(themeToStore('uname', 'green')).toBeNull()
  })

  it('feeds uname lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('uname | tac')).toEqual([unameInfo.kernelName])
    expect(outputLines('echo hi | uname -n')).toEqual([shellName])
    expect(outputLines('echo hi | uname -n')).not.toContain('hi')
    expect(outputLines('uname -a | wc -w')).toEqual(['6'])
    expect(outputLines('echo hi | uname extra | wc -l')).toEqual([
      "uname: extra operand 'extra'",
    ])
    expect(outputLines('uname -x | wc -l')).toEqual([
      "uname: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | uname', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | uname', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | uname', 'amber')).toBeNull()
  })

  it('prints a shell error for an extra operand or a bad flag', () => {
    expect(outputLines('uname extra')).toEqual([
      "uname: extra operand 'extra'",
    ])
    expect(outputLines('uname -x')).toEqual(["uname: invalid option -- 'x'"])
    expect(cwdAfter('uname -x', 'projects')).toBe('projects')
    expect(themeAfter('uname -x', 'mono')).toBe('mono')
    expect(themeToStore('uname', 'amber')).toBeNull()
    expect(outputLines('uname extra').join('\n')).not.toContain('coming soon')
  })

  it('lists uname in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'uname')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print system information')
    expect(outputLines('help')).toContain(
      `${'uname'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man uname')
    expect(page).toEqual(manCommand(['uname']))
    expect(page).toContain('    uname — Print system information')
    expect(page).toContain('    uname [-asnrvmo]')
    expect(page.join('\n')).toContain('-a prints the kernel name')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('theme', () => {
  it('lists the themes and marks the current one', () => {
    expect(runLine('theme')[0]).toEqual({ kind: 'echo', line: 'theme', cwd: '' })
    expect(outputLines('theme')).toEqual(['green  current', 'amber', 'mono'])
    expect(outputLines('  theme  ', 'projects', [], 'amber')).toEqual([
      'green',
      'amber  current',
      'mono',
    ])
    expect(runLine('  theme  ', 'projects', [], 'amber')[0]).toEqual({
      kind: 'echo',
      line: '  theme  ',
      cwd: 'projects',
    })
    expect(outputLines('theme', '', [], 'mono')).toEqual([
      'green',
      'amber',
      'mono   current',
    ])
    expect(themeAfter('theme')).toBe('green')
    expect(themeAfter('theme', 'mono')).toBe('mono')
    expect(themeToStore('theme', 'amber')).toBeNull()
    expect(cwdAfter('theme', 'projects')).toBe('projects')
  })

  it('switches to a theme and prints a short confirmation', () => {
    expect(outputLines('theme amber')).toEqual(['theme set to amber'])
    expect(themeAfter('theme amber')).toBe('amber')
    expect(themeToStore('theme amber')).toBe('amber')
    expect(outputLines('  theme   mono  ', 'projects', [], 'amber')).toEqual([
      'theme set to mono',
    ])
    expect(runLine('  theme   mono  ', 'projects', [], 'amber')[0]).toEqual({
      kind: 'echo',
      line: '  theme   mono  ',
      cwd: 'projects',
    })
    expect(themeAfter('  theme   mono  ', 'amber')).toBe('mono')
    expect(themeToStore('  theme   mono  ', 'amber')).toBe('mono')
    expect(outputLines('theme green', '', [], 'green')).toEqual([
      'theme set to green',
    ])
    expect(themeAfter('theme green', 'green')).toBe('green')
    expect(themeToStore('theme green', 'green')).toBe('green')
    expect(cwdAfter('theme amber', 'projects')).toBe('projects')
    expect(themeAfter('clear', 'amber')).toBe('amber')
    expect(themeAfter('pwd', 'mono')).toBe('mono')
  })

  it('prints a shell error for an unknown theme and leaves it unchanged', () => {
    localStorage.removeItem(THEME_STORAGE_KEY)

    expect(outputLines('theme nope', 'projects', [], 'amber')).toEqual([
      'theme: nope: No such theme',
    ])
    expect(runLine('theme nope', 'projects', [], 'amber')[0]).toEqual({
      kind: 'echo',
      line: 'theme nope',
      cwd: 'projects',
    })
    expect(themeAfter('theme nope', 'amber')).toBe('amber')
    expect(themeToStore('theme nope', 'amber')).toBeNull()
    expect(outputLines('theme Green', '', [], 'mono')).toEqual([
      'theme: Green: No such theme',
    ])
    expect(themeAfter('theme Green', 'mono')).toBe('mono')
    expect(outputLines('theme amber mono', '', [], 'green')).toEqual([
      'theme: too many arguments',
    ])
    expect(themeAfter('theme amber mono', 'mono')).toBe('mono')
    expect(themeToStore('theme amber mono', 'mono')).toBeNull()
    expect(outputLines('Theme')).toEqual(['command not found: Theme'])
    expect(themeAfter('Theme', 'amber')).toBe('amber')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    expect(outputLines('theme nope').join('\n')).not.toContain('coming soon')
  })

  it('lists theme in help', () => {
    const command = COMMANDS.find((entry) => entry.name === 'theme')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('List or switch color themes')
    expect(outputLines('help')).toContain(
      `${'theme'.padEnd(width)}  ${command?.description}`,
    )
  })
})

describe('neofetch', () => {
  it('prints the summary card for the current theme', () => {
    const card = neofetchCard('amber', shellUser, shellName)
    expect(runLine('neofetch', 'projects', [], 'amber')).toEqual([
      { kind: 'echo', line: 'neofetch', cwd: 'projects' },
      { kind: 'card', logo: card.logo, info: card.info },
    ])
    expect(
      card.info.some((line) => line.startsWith('theme:') && line.includes('amber')),
    ).toBe(true)
    expect(cwdAfter('neofetch', 'projects')).toBe('projects')
    expect(themeAfter('neofetch', 'amber')).toBe('amber')
    expect(themeToStore('neofetch', 'amber')).toBeNull()
  })

  it('prints the same card when extra arguments are given', () => {
    expect(runLine('  neofetch   extra  ', 'projects', [], 'mono').slice(1)).toEqual(
      runLine('neofetch', '', [], 'mono').slice(1),
    )
    expect(runLine('  neofetch   extra  ', 'projects')[0]).toEqual({
      kind: 'echo',
      line: '  neofetch   extra  ',
      cwd: 'projects',
    })
    expect(outputLines('Neofetch')).toEqual(['command not found: Neofetch'])
    expect(cwdAfter('Neofetch', 'projects')).toBe('projects')
    expect(themeAfter('  neofetch   extra  ', 'mono')).toBe('mono')
  })

  it('lists neofetch in help', () => {
    const command = COMMANDS.find((entry) => entry.name === 'neofetch')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print a summary card')
    expect(outputLines('help')).toContain(
      `${'neofetch'.padEnd(width)}  ${command?.description}`,
    )
  })
})

describe('tree', () => {
  const rootTree = [
    '.',
    '├── about.txt',
    '├── projects',
    '│   ├── algo-visualizer.txt',
    '│   ├── code-racer.txt',
    '│   ├── pc-build-planner.txt',
    '│   └── terminal-portfolio.txt',
    '└── resume.txt',
    '',
    '1 directory, 6 files',
  ]

  const projectsTree = [
    'projects',
    '├── algo-visualizer.txt',
    '├── code-racer.txt',
    '├── pc-build-planner.txt',
    '└── terminal-portfolio.txt',
    '',
    '0 directories, 4 files',
  ]

  it('prints the root as an indented tree', () => {
    expect(projects.map((project) => project.name).sort()).toEqual([
      'algo-visualizer',
      'code-racer',
      'pc-build-planner',
      'terminal-portfolio',
    ])
    expect(runLine('tree')[0]).toEqual({ kind: 'echo', line: 'tree', cwd: '' })
    expect(outputLines('tree')).toEqual(rootTree)
    expect(outputLines('tree .')).toEqual(rootTree)
    expect(outputLines('tree /')).toEqual(['/', ...rootTree.slice(1)])
    expect(outputLines('tree ~')).toEqual(['~', ...rootTree.slice(1)])
    expect(outputLines('tree projects/..')).toEqual([
      'projects/..',
      ...rootTree.slice(1),
    ])
    expect(outputLines('tree').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('tree', 'projects')).toBe('projects')
  })

  it('prints a subdirectory from a path argument', () => {
    expect(outputLines('tree projects')).toEqual(projectsTree)
    expect(outputLines('tree projects/')).toEqual([
      'projects/',
      ...projectsTree.slice(1),
    ])
    expect(outputLines('tree ./projects')).toEqual([
      './projects',
      ...projectsTree.slice(1),
    ])
    expect(outputLines('tree ~/projects')).toEqual([
      '~/projects',
      ...projectsTree.slice(1),
    ])
    expect(outputLines('tree /projects')).toEqual([
      '/projects',
      ...projectsTree.slice(1),
    ])
  })

  it('defaults to the current directory', () => {
    expect(runLine('tree', 'projects')[0]).toEqual({
      kind: 'echo',
      line: 'tree',
      cwd: 'projects',
    })
    expect(outputLines('tree', 'projects')).toEqual([
      '.',
      ...projectsTree.slice(1),
    ])
    expect(outputLines('tree .', 'projects')).toEqual([
      '.',
      ...projectsTree.slice(1),
    ])
    expect(outputLines('tree ..', 'projects')).toEqual([
      '..',
      ...rootTree.slice(1),
    ])
    expect(outputLines('tree ../projects', 'projects')).toEqual([
      '../projects',
      ...projectsTree.slice(1),
    ])
    expect(cwdAfter('tree', 'projects')).toBe('projects')
    expect(cwdAfter('tree ..', 'projects')).toBe('projects')
  })

  it('reports a missing path, a file, and too many arguments', () => {
    expect(outputLines('tree nope')).toEqual([
      'tree: nope: No such file or directory',
    ])
    expect(outputLines('tree about.txt')).toEqual([
      'tree: about.txt: Not a directory',
    ])
    expect(outputLines('tree about.txt/')).toEqual([
      'tree: about.txt/: Not a directory',
    ])
    expect(outputLines('tree about.txt/extra')).toEqual([
      'tree: about.txt/extra: Not a directory',
    ])
    expect(outputLines('tree projects/code-racer.txt')).toEqual([
      'tree: projects/code-racer.txt: Not a directory',
    ])
    expect(outputLines('tree projects extra')).toEqual([
      'tree: too many arguments',
    ])
    expect(outputLines('tree about.txt', 'projects')).toEqual([
      'tree: about.txt: No such file or directory',
    ])
    expect(outputLines('tree ../about.txt', 'projects')).toEqual([
      'tree: ../about.txt: Not a directory',
    ])
    expect(outputLines('tree ../missing', 'projects')).toEqual([
      'tree: ../missing: No such file or directory',
    ])
    expect(outputLines('Tree')).toEqual(['command not found: Tree'])
    expect(cwdAfter('tree nope', 'projects')).toBe('projects')
    expect(cwdAfter('tree about.txt')).toBe('')
    expect(outputLines('tree nope').join('\n')).not.toContain('coming soon')
  })

  it('lists tree in help', () => {
    const command = COMMANDS.find((entry) => entry.name === 'tree')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print the directory tree')
    expect(outputLines('help')).toContain(
      `${'tree'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(' ')[0])).toContain(
      'tree',
    )
  })
})

describe('ls -l', () => {
  function charCount(path: string, cwd = ''): number {
    const text = outputLines(`cat ${path}`, cwd)
    return text.reduce((sum, line) => sum + line.length + 1, 0)
  }

  function columnWidth(sizes: readonly number[]): number {
    return sizes.reduce(
      (width, size) => Math.max(width, String(size).length),
      1,
    )
  }

  function longLine(
    marker: '-' | 'd',
    size: number,
    name: string,
    width: number,
  ): string {
    return `${marker} ${String(size).padStart(width)} ${name}`
  }

  function directoryRows(
    listed: readonly string[],
  ): Array<{ marker: '-' | 'd'; size: number; name: string }> {
    return listed.map((listedName) => {
      const directory = listedName.endsWith('/')
      const name = directory ? listedName.slice(0, -1) : listedName
      if (directory) {
        return {
          marker: 'd' as const,
          size: outputLines(`ls ${name}`).length,
          name,
        }
      }
      return { marker: '-' as const, size: charCount(name), name }
    })
  }

  function formatRows(
    rows: ReadonlyArray<{ marker: '-' | 'd'; size: number; name: string }>,
    width: number,
  ): string[] {
    return rows.map((row) => longLine(row.marker, row.size, row.name, width))
  }

  it('prints a type marker, a size, and a name in aligned columns', () => {
    expect(runLine('ls -l')[0]).toEqual({ kind: 'echo', line: 'ls -l', cwd: '' })

    const listed = outputLines('ls')
    const rows = directoryRows(listed)
    const about = rows.find((row) => row.name === 'about.txt')
    const projectsRow = rows.find((row) => row.name === 'projects')
    const resume = rows.find((row) => row.name === 'resume.txt')
    expect(about?.marker).toBe('-')
    expect(projectsRow?.marker).toBe('d')
    expect(resume?.marker).toBe('-')
    expect(projectsRow?.size).toBe(outputLines('ls projects').length)
    expect(projectsRow?.size).toBe(projects.length)
    expect(about?.size).toBe(charCount('about.txt'))
    expect(resume?.size).toBe(charCount('resume.txt'))
    expect(about?.size).toBeGreaterThanOrEqual(10)
    expect(projectsRow?.size).toBeLessThan(10)

    const width = columnWidth(rows.map((row) => row.size))
    const lines = formatRows(rows, width)
    expect(outputLines('ls -l')).toEqual(lines)
    expect(outputLines('ls -l .')).toEqual(lines)
    expect(outputLines('ls -l /')).toEqual(lines)
    expect(outputLines('ls -l ~')).toEqual(lines)
    expect(outputLines('ls -l projects/..')).toEqual(lines)
    expect(outputLines('ls -l --')).toEqual(lines)
    expect(outputLines('ls -ll')).toEqual(lines)
    expect(outputLines('ls -l -l')).toEqual(lines)

    const aboutLine = lines.find((line) => line.endsWith(' about.txt'))
    const projectsLine = lines.find((line) => line.endsWith(' projects'))
    expect(aboutLine?.indexOf(' about.txt')).toBe(
      projectsLine?.indexOf(' projects'),
    )
    expect(projectsLine?.startsWith('d ')).toBe(true)
    expect(projectsLine?.endsWith('/')).toBe(false)
    expect(aboutLine?.startsWith('- ')).toBe(true)

    const aboutText = outputLines('cat about.txt')
    expect(aboutText.length).toBeGreaterThan(0)
    expect(about?.size).toBe(
      aboutText.reduce((sum, line) => sum + line.length + 1, 0),
    )
    expect(outputLines('wc -c about.txt')[0]?.trim().split(/\s+/)[0]).toBe(
      String(about?.size),
    )
    expect(lines.join('\n')).not.toContain('coming soon')
    expect(cwdAfter('ls -l', 'projects')).toBe('projects')
    expect(themeAfter('ls -l', 'amber')).toBe('amber')
    expect(themeToStore('ls -l', 'amber')).toBeNull()
  })

  it('lists a directory from the current directory and a file as the typed path', () => {
    const projectNames = outputLines('ls projects')
    const projectRows = projectNames.map((name) => ({
      marker: '-' as const,
      size: charCount(`projects/${name}`),
      name,
    }))
    const projectWidth = columnWidth(projectRows.map((row) => row.size))
    const projectLines = formatRows(projectRows, projectWidth)
    expect(projectNames).toEqual(projects.map((project) => `${project.name}.txt`).sort())
    expect(outputLines('ls -l projects')).toEqual(projectLines)
    expect(outputLines('ls -l projects/')).toEqual(projectLines)
    expect(outputLines('ls -l ./projects')).toEqual(projectLines)
    expect(outputLines('ls -l ~/projects')).toEqual(projectLines)
    expect(outputLines('ls -l /projects')).toEqual(projectLines)
    expect(outputLines('ls projects -l')).toEqual(projectLines)
    expect(outputLines('  ls   -l   projects  ')).toEqual(projectLines)
    expect(outputLines('ls -l', 'projects')).toEqual(projectLines)
    expect(outputLines('ls -l .', 'projects')).toEqual(projectLines)
    expect(outputLines('ls -l ./', 'projects')).toEqual(projectLines)
    expect(runLine('ls -l', 'projects')[0]).toEqual({
      kind: 'echo',
      line: 'ls -l',
      cwd: 'projects',
    })

    const aboutSize = charCount('about.txt')
    const resumeSize = charCount('resume.txt')
    expect(outputLines('ls -l about.txt')).toEqual([
      longLine('-', aboutSize, 'about.txt', String(aboutSize).length),
    ])
    expect(outputLines('ls -l ./about.txt')).toEqual([
      longLine('-', aboutSize, './about.txt', String(aboutSize).length),
    ])
    expect(outputLines('ls -l /resume.txt')).toEqual([
      longLine('-', resumeSize, '/resume.txt', String(resumeSize).length),
    ])
    expect(outputLines('ls -l ~/resume.txt')).toEqual([
      longLine('-', resumeSize, '~/resume.txt', String(resumeSize).length),
    ])
    expect(outputLines('ls -l projects/../about.txt')).toEqual([
      longLine(
        '-',
        aboutSize,
        'projects/../about.txt',
        String(aboutSize).length,
      ),
    ])
    expect(outputLines('ls -l ../', 'projects')).toEqual(outputLines('ls -l'))
    expect(outputLines('ls -l ../about.txt', 'projects')).toEqual([
      longLine('-', aboutSize, '../about.txt', String(aboutSize).length),
    ])
    expect(outputLines('ls -l ~/about.txt', 'projects')).toEqual([
      longLine('-', aboutSize, '~/about.txt', String(aboutSize).length),
    ])
    expect(outputLines('ls -l /about.txt', 'projects')).toEqual([
      longLine('-', aboutSize, '/about.txt', String(aboutSize).length),
    ])

    const project = projects[0]
    const projectFile = `${project?.name}.txt`
    const projectSize = charCount(`projects/${projectFile}`)
    expect(outputLines(`ls -l ${projectFile}`, 'projects')).toEqual([
      longLine('-', projectSize, projectFile, String(projectSize).length),
    ])
    expect(outputLines(`ls -l projects/${projectFile}`)).toEqual([
      longLine(
        '-',
        projectSize,
        `projects/${projectFile}`,
        String(projectSize).length,
      ),
    ])
    expect(outputLines('ls -l about.txt', 'projects')).toEqual([
      'ls: about.txt: No such file or directory',
    ])
    expect(cwdAfter('ls -l ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('ls -l projects')).toBe('')
  })

  it('aligns every entry when several paths are given', () => {
    const rootRows = directoryRows(outputLines('ls'))
    const projectNames = outputLines('ls projects')
    const projectRows = projectNames.map((name) => ({
      marker: '-' as const,
      size: charCount(`projects/${name}`),
      name,
    }))
    const aboutSize = charCount('about.txt')
    const resumeSize = charCount('resume.txt')
    const width = columnWidth([
      ...rootRows.map((row) => row.size),
      ...projectRows.map((row) => row.size),
      aboutSize,
    ])
    const projectWidth = columnWidth([
      ...projectRows.map((row) => row.size),
      aboutSize,
    ])
    const fileWidth = columnWidth([aboutSize, resumeSize])

    expect(outputLines('ls -l . projects')).toEqual([
      '.:',
      ...formatRows(rootRows, width),
      '',
      'projects:',
      ...formatRows(projectRows, width),
    ])
    expect(outputLines('ls -l projects about.txt')).toEqual([
      'projects:',
      ...formatRows(projectRows, projectWidth),
      '',
      longLine('-', aboutSize, 'about.txt', projectWidth),
    ])
    expect(outputLines('ls -l about.txt resume.txt')).toEqual([
      longLine('-', aboutSize, 'about.txt', fileWidth),
      '',
      longLine('-', resumeSize, 'resume.txt', fileWidth),
    ])
    expect(outputLines('ls -l projects about.txt nope')).toEqual([
      'projects:',
      ...formatRows(projectRows, projectWidth),
      '',
      longLine('-', aboutSize, 'about.txt', projectWidth),
      '',
      'ls: nope: No such file or directory',
    ])

    const mixed = outputLines('ls -l projects about.txt')
    const projectLine = mixed.find((line) => line.endsWith(` ${projectNames[0]}`))
    const aboutLine = mixed.find((line) => line.endsWith(' about.txt'))
    expect(projectLine?.indexOf(` ${projectNames[0]}`)).toBe(
      aboutLine?.indexOf(' about.txt'),
    )
  })

  it('reports a missing path and an unknown flag', () => {
    expect(outputLines('ls -l nope')).toEqual([
      'ls: nope: No such file or directory',
    ])
    expect(outputLines('ls -l projects/missing')).toEqual([
      'ls: projects/missing: No such file or directory',
    ])
    expect(outputLines('ls -l about.txt/')).toEqual([
      'ls: about.txt/: Not a directory',
    ])
    expect(outputLines('ls -l about.txt/extra')).toEqual([
      'ls: about.txt/extra: Not a directory',
    ])
    expect(outputLines('ls -l ../missing', 'projects')).toEqual([
      'ls: ../missing: No such file or directory',
    ])
    expect(outputLines('ls -l nope about.txt')).toEqual([
      'ls: nope: No such file or directory',
      '',
      longLine(
        '-',
        charCount('about.txt'),
        'about.txt',
        String(charCount('about.txt')).length,
      ),
    ])
    expect(outputLines('ls -- about.txt')).toEqual(['about.txt'])
    expect(outputLines('ls -l -- about.txt')).toEqual(outputLines('ls -l about.txt'))
    expect(outputLines('ls -- -l')).toEqual(['ls: -l: No such file or directory'])
    expect(outputLines('ls -l -- -l')).toEqual([
      'ls: -l: No such file or directory',
    ])
    expect(outputLines('ls -x')).toEqual(["ls: invalid option -- 'x'"])
    expect(outputLines('ls -lx')).toEqual(["ls: invalid option -- 'x'"])
    expect(outputLines('ls -xl')).toEqual(["ls: invalid option -- 'x'"])
    expect(outputLines('ls -al')).toEqual(["ls: invalid option -- 'a'"])
    expect(outputLines('ls -L')).toEqual(["ls: invalid option -- 'L'"])
    expect(outputLines('ls -l -x')).toEqual(["ls: invalid option -- 'x'"])
    expect(outputLines('ls nope -x')).toEqual(["ls: invalid option -- 'x'"])
    expect(outputLines('ls -lprojects')).toEqual(["ls: invalid option -- 'p'"])
    expect(outputLines('LS -l')).toEqual(['command not found: LS'])
    expect(cwdAfter('ls -l nope', 'projects')).toBe('projects')
    expect(cwdAfter('ls -x', 'projects')).toBe('projects')
    expect(themeAfter('ls -x', 'mono')).toBe('mono')
    expect(themeToStore('ls -l nope', 'amber')).toBeNull()
    expect(outputLines('ls -l nope').join('\n')).not.toContain('coming soon')
  })

  it('describes -l on the ls manual page', () => {
    const page = outputLines('man ls')
    expect(page).toEqual(manCommand(['ls']))
    expect(page).toContain('    ls — List directory contents')
    expect(page).toContain('    ls [-l] [path...]')
    expect(page.join('\n')).toContain('type marker')
    expect(page.join('\n')).toContain('character count')
    expect(page.join('\n')).toContain('entry count')
    expect(page.join('\n')).toContain('unknown flag')
    expect(page.join('\n')).not.toContain('coming soon')

    const command = COMMANDS.find((entry) => entry.name === 'ls')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))
    expect(command?.description).toBe('List directory contents')
    expect(outputLines('help')).toContain(
      `${'ls'.padEnd(width)}  ${command?.description}`,
    )
  })
})

describe('wc', () => {
  function countText(lines: readonly string[]): {
    lines: number
    words: number
    chars: number
  } {
    let words = 0
    let chars = 0
    for (const line of lines) {
      words += line.split(/\s+/).filter((word) => word !== '').length
      chars += line.length + 1
    }
    return { lines: lines.length, words, chars }
  }

  function columnWidth(values: readonly number[]): number {
    return values.reduce(
      (width, value) => Math.max(width, String(value).length),
      1,
    )
  }

  function wcLine(
    counts: { lines: number; words: number; chars: number },
    label: string,
    fields: { lines: boolean; words: boolean; chars: boolean } = {
      lines: true,
      words: true,
      chars: true,
    },
    width?: number,
  ): string {
    const values = [
      ...(fields.lines ? [counts.lines] : []),
      ...(fields.words ? [counts.words] : []),
      ...(fields.chars ? [counts.chars] : []),
    ]
    const column = width ?? columnWidth(values)
    return `${values.map((value) => String(value).padStart(column)).join(' ')} ${label}`
  }

  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('prints line, word, and character counts with the path', () => {
    expect(runLine('wc about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'wc about.txt',
      cwd: '',
    })

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`wc ${path}`)).toEqual([
        wcLine(countText(text), path),
      ])
    }

    const resumeText = outputLines('cat resume.txt')
    expect(resumeText).toContain('')
    expect(countText(resumeText).lines).toBe(resumeText.length)
    expect(outputLines('wc   resume.txt')[0]).toBe(
      wcLine(countText(resumeText), 'resume.txt'),
    )
    expect(outputLines('wc about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('wc about.txt', 'projects')).toBe('projects')
    expect(themeAfter('wc about.txt', 'amber')).toBe('amber')
    expect(themeToStore('wc about.txt', 'amber')).toBeNull()
  })

  it('prints only the counts selected by -l, -w, and -c', () => {
    const counts = countText(outputLines('cat about.txt'))
    const linesOnly = { lines: true, words: false, chars: false }
    const wordsOnly = { lines: false, words: true, chars: false }
    const charsOnly = { lines: false, words: false, chars: true }
    const linesAndWords = { lines: true, words: true, chars: false }
    const linesAndChars = { lines: true, words: false, chars: true }

    expect(outputLines('wc -l about.txt')).toEqual([
      wcLine(counts, 'about.txt', linesOnly),
    ])
    expect(outputLines('wc -w about.txt')).toEqual([
      wcLine(counts, 'about.txt', wordsOnly),
    ])
    expect(outputLines('wc -c about.txt')).toEqual([
      wcLine(counts, 'about.txt', charsOnly),
    ])
    expect(outputLines('wc -lw about.txt')).toEqual([
      wcLine(counts, 'about.txt', linesAndWords),
    ])
    expect(outputLines('wc -c -l about.txt')).toEqual([
      wcLine(counts, 'about.txt', linesAndChars),
    ])
    expect(outputLines('wc -lwc about.txt')).toEqual(outputLines('wc about.txt'))
    expect(outputLines('wc about.txt -w')).toEqual(outputLines('wc -w about.txt'))
    expect(outputLines('wc -l -w -c about.txt')).toEqual(
      outputLines('wc about.txt'),
    )
    expect(outputLines('  wc   -l   about.txt  ')).toEqual([
      wcLine(counts, 'about.txt', linesOnly),
    ])
  })

  it('totals more than one file', () => {
    const aboutCounts = countText(outputLines('cat about.txt'))
    const resumeCounts = countText(outputLines('cat resume.txt'))
    const total = {
      lines: aboutCounts.lines + resumeCounts.lines,
      words: aboutCounts.words + resumeCounts.words,
      chars: aboutCounts.chars + resumeCounts.chars,
    }
    const width = columnWidth([
      aboutCounts.lines,
      aboutCounts.words,
      aboutCounts.chars,
      resumeCounts.lines,
      resumeCounts.words,
      resumeCounts.chars,
      total.lines,
      total.words,
      total.chars,
    ])

    expect(outputLines('wc about.txt resume.txt')).toEqual([
      wcLine(aboutCounts, 'about.txt', undefined, width),
      wcLine(resumeCounts, 'resume.txt', undefined, width),
      wcLine(total, 'total', undefined, width),
    ])
    expect(outputLines('wc -l about.txt resume.txt')).toEqual([
      wcLine(
        aboutCounts,
        'about.txt',
        { lines: true, words: false, chars: false },
        columnWidth([aboutCounts.lines, resumeCounts.lines, total.lines]),
      ),
      wcLine(
        resumeCounts,
        'resume.txt',
        { lines: true, words: false, chars: false },
        columnWidth([aboutCounts.lines, resumeCounts.lines, total.lines]),
      ),
      wcLine(
        total,
        'total',
        { lines: true, words: false, chars: false },
        columnWidth([aboutCounts.lines, resumeCounts.lines, total.lines]),
      ),
    ])
  })

  it('resolves paths from the current directory', () => {
    const aboutCounts = countText(outputLines('cat about.txt'))
    const project = projects[0]
    const projectPath = `${project?.name}.txt`
    const projectCounts = countText(
      outputLines(`cat projects/${projectPath}`),
    )

    expect(outputLines('wc ../about.txt', 'projects')).toEqual([
      wcLine(aboutCounts, '../about.txt'),
    ])
    expect(outputLines('wc ~/about.txt', 'projects')).toEqual([
      wcLine(aboutCounts, '~/about.txt'),
    ])
    expect(outputLines('wc /about.txt', 'projects')).toEqual([
      wcLine(aboutCounts, '/about.txt'),
    ])
    expect(outputLines('wc ./about.txt')).toEqual([
      wcLine(aboutCounts, './about.txt'),
    ])
    expect(outputLines(`wc ${projectPath}`, 'projects')).toEqual([
      wcLine(projectCounts, projectPath),
    ])
    expect(outputLines('wc about.txt', 'projects')).toEqual([
      'wc: about.txt: No such file or directory',
    ])
    expect(outputLines('wc projects/../about.txt')).toEqual([
      wcLine(aboutCounts, 'projects/../about.txt'),
    ])
    expect(cwdAfter('wc ../about.txt', 'projects')).toBe('projects')
  })

  it('reports a missing operand, a bad flag, a missing path, and a directory', () => {
    expect(outputLines('wc')).toEqual(['wc: missing operand'])
    expect(outputLines('wc -l')).toEqual(['wc: missing operand'])
    expect(outputLines('wc --')).toEqual(['wc: missing operand'])
    expect(outputLines('wc -x about.txt')).toEqual([
      "wc: invalid option -- 'x'",
    ])
    expect(outputLines('wc -lx about.txt')).toEqual([
      "wc: invalid option -- 'x'",
    ])
    expect(outputLines('wc foo')).toEqual([
      'wc: foo: No such file or directory',
    ])
    expect(outputLines('wc -- -l')).toEqual([
      'wc: -l: No such file or directory',
    ])
    expect(outputLines('wc projects')).toEqual([
      'wc: projects: Is a directory',
    ])
    expect(outputLines('wc projects/')).toEqual([
      'wc: projects/: Is a directory',
    ])
    expect(outputLines('wc about.txt/')).toEqual([
      'wc: about.txt/: Not a directory',
    ])
    expect(outputLines('wc about.txt/extra')).toEqual([
      'wc: about.txt/extra: Not a directory',
    ])
    expect(outputLines('wc foo about.txt')).toEqual([
      'wc: foo: No such file or directory',
      wcLine(countText(outputLines('cat about.txt')), 'about.txt'),
      wcLine(countText(outputLines('cat about.txt')), 'total'),
    ])
    expect(outputLines('wc missing-a missing-b')).toEqual([
      'wc: missing-a: No such file or directory',
      'wc: missing-b: No such file or directory',
      '0 0 0 total',
    ])
    expect(outputLines('WC')).toEqual(['command not found: WC'])
    expect(cwdAfter('wc nope', 'projects')).toBe('projects')
    expect(cwdAfter('wc projects')).toBe('')
    expect(outputLines('wc nope').join('\n')).not.toContain('coming soon')
  })

  it('lists wc in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'wc')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Count lines, words, and characters')
    expect(outputLines('help')).toContain(
      `${'wc'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual(
      [...KNOWN_COMMANDS],
    )

    const page = outputLines('man wc')
    expect(page).toEqual(manCommand(['wc']))
    expect(page).toContain('    wc — Count lines, words, and characters')
    expect(page).toContain('    wc [-lwc] file...')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('head and tail', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  function withHeader(path: string, body: readonly string[]): string[] {
    return [`==> ${path} <==`, ...body]
  }

  it('prints the first or last 10 lines, or the whole file when it is shorter', () => {
    expect(runLine('head about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'head about.txt',
      cwd: '',
    })
    expect(runLine('tail resume.txt')[0]).toEqual({
      kind: 'echo',
      line: 'tail resume.txt',
      cwd: '',
    })

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(text.length).toBeLessThanOrEqual(10)
      expect(outputLines(`head ${path}`)).toEqual(text.slice(0, 10))
      expect(outputLines(`tail ${path}`)).toEqual(text.slice(-10))
      expect(outputLines(`head -n 10 ${path}`)).toEqual(
        outputLines(`head ${path}`),
      )
      expect(outputLines(`tail -n 10 ${path}`)).toEqual(
        outputLines(`tail ${path}`),
      )
    }

    const resumeText = outputLines('cat resume.txt')
    expect(resumeText.length).toBeGreaterThan(1)
    expect(resumeText).toContain('')
    expect(outputLines('head resume.txt')).toEqual(resumeText)
    expect(outputLines('tail resume.txt')).toEqual(resumeText)
    expect(outputLines('head about.txt').join('\n')).not.toContain('coming soon')
    expect(outputLines('tail about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('head about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('tail about.txt', 'projects')).toBe('projects')
    expect(themeAfter('head about.txt', 'amber')).toBe('amber')
    expect(themeAfter('tail resume.txt', 'mono')).toBe('mono')
    expect(themeToStore('head about.txt', 'amber')).toBeNull()
    expect(themeToStore('tail resume.txt', 'mono')).toBeNull()
  })

  it('prints the count given by -n', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    const blankAt = resumeText.indexOf('')

    expect(aboutText.length).toBeGreaterThan(2)
    expect(resumeText.length).toBeGreaterThan(4)
    expect(blankAt).toBeGreaterThan(0)

    expect(outputLines('head -n 1 about.txt')).toEqual(aboutText.slice(0, 1))
    expect(outputLines('head -n 2 about.txt')).toEqual(aboutText.slice(0, 2))
    expect(outputLines('tail -n 1 about.txt')).toEqual(aboutText.slice(-1))
    expect(outputLines('tail -n 2 resume.txt')).toEqual(resumeText.slice(-2))
    expect(outputLines('head -n 4 resume.txt')).toEqual(resumeText.slice(0, 4))
    expect(outputLines('tail -n 4 resume.txt')).toEqual(resumeText.slice(-4))
    expect(outputLines('head -n1 about.txt')).toEqual(aboutText.slice(0, 1))
    expect(outputLines('tail -n2 resume.txt')).toEqual(resumeText.slice(-2))
    expect(outputLines('head -n 01 about.txt')).toEqual(aboutText.slice(0, 1))
    expect(outputLines('head about.txt -n 2')).toEqual(
      outputLines('head -n 2 about.txt'),
    )
    expect(outputLines('tail resume.txt -n 2')).toEqual(
      outputLines('tail -n 2 resume.txt'),
    )
    expect(outputLines('head -n 2 -n 1 about.txt')).toEqual(aboutText.slice(0, 1))
    expect(outputLines('tail -n 1 -n 3 resume.txt')).toEqual(resumeText.slice(-3))
    expect(outputLines('head -n 2 -- about.txt')).toEqual(aboutText.slice(0, 2))
    expect(outputLines('tail -- resume.txt')).toEqual(resumeText)
    expect(outputLines('  head   -n   2   about.txt  ')).toEqual(
      aboutText.slice(0, 2),
    )
    expect(runLine('  head   -n   2   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  head   -n   2   about.txt  ',
      cwd: '',
    })
    expect(outputLines('head -n 100 about.txt')).toEqual(aboutText)
    expect(outputLines('tail -n 100 resume.txt')).toEqual(resumeText)
    expect(outputLines(`head -n ${resumeText.length} resume.txt`)).toEqual(
      resumeText,
    )
    expect(outputLines(`head -n ${resumeText.length - 1} resume.txt`)).toEqual(
      resumeText.slice(0, -1),
    )
    expect(outputLines(`tail -n ${resumeText.length} resume.txt`)).toEqual(
      resumeText,
    )
    expect(outputLines(`tail -n ${resumeText.length - 1} resume.txt`)).toEqual(
      resumeText.slice(1),
    )
    expect(outputLines(`head -n ${blankAt + 1} resume.txt`).at(-1)).toBe('')
    expect(outputLines('head -n 1 resume.txt')).not.toEqual(
      outputLines('tail -n 1 resume.txt'),
    )
  })

  it('prints a header when several files are given', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('head -n 1 about.txt resume.txt')).toEqual([
      ...withHeader('about.txt', aboutText.slice(0, 1)),
      '',
      ...withHeader('resume.txt', resumeText.slice(0, 1)),
    ])
    expect(outputLines('tail -n 1 about.txt resume.txt')).toEqual([
      ...withHeader('about.txt', aboutText.slice(-1)),
      '',
      ...withHeader('resume.txt', resumeText.slice(-1)),
    ])
    expect(outputLines('head about.txt resume.txt')).toEqual([
      ...withHeader('about.txt', aboutText),
      '',
      ...withHeader('resume.txt', resumeText),
    ])
    expect(outputLines('head -n 2 foo about.txt')).toEqual([
      'head: foo: No such file or directory',
      '',
      ...withHeader('about.txt', aboutText.slice(0, 2)),
    ])
    expect(outputLines('tail missing-a missing-b')).toEqual([
      'tail: missing-a: No such file or directory',
      '',
      'tail: missing-b: No such file or directory',
    ])
  })

  it('resolves paths from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    const project = projects[0]
    const projectPath = `${project?.name}.txt`
    const projectText = outputLines(`cat projects/${projectPath}`)

    expect(outputLines('head -n 2 ../about.txt', 'projects')).toEqual(
      aboutText.slice(0, 2),
    )
    expect(outputLines('tail -n 1 ~/about.txt', 'projects')).toEqual(
      aboutText.slice(-1),
    )
    expect(outputLines('head -n 1 /about.txt', 'projects')).toEqual(
      aboutText.slice(0, 1),
    )
    expect(outputLines('tail -n 2 ./about.txt')).toEqual(aboutText.slice(-2))
    expect(outputLines(`head -n 1 ${projectPath}`, 'projects')).toEqual(
      projectText.slice(0, 1),
    )
    expect(outputLines(`tail -n 1 ${projectPath}`, 'projects')).toEqual(
      projectText.slice(-1),
    )
    expect(outputLines('tail about.txt', 'projects')).toEqual([
      'tail: about.txt: No such file or directory',
    ])
    expect(outputLines('head -n 2 projects/../about.txt')).toEqual(
      aboutText.slice(0, 2),
    )
    expect(outputLines('tail -n 1 ~/resume.txt')).toEqual(resumeText.slice(-1))
    expect(cwdAfter('head -n 1 ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('tail ../resume.txt', 'projects')).toBe('projects')
  })

  it('reports a missing operand, a bad count, a missing path, and a directory', () => {
    for (const command of ['head', 'tail'] as const) {
      expect(outputLines(command)).toEqual([`${command}: missing operand`])
      expect(outputLines(`${command} -n`)).toEqual([
        `${command}: option requires an argument -- 'n'`,
      ])
      expect(outputLines(`${command} -n 2`)).toEqual([
        `${command}: missing operand`,
      ])
      expect(outputLines(`${command} --`)).toEqual([
        `${command}: missing operand`,
      ])
      expect(outputLines(`${command} -x about.txt`)).toEqual([
        `${command}: invalid option -- 'x'`,
      ])
      expect(outputLines(`${command} -n 0 about.txt`)).toEqual([
        `${command}: invalid number of lines: '0'`,
      ])
      expect(outputLines(`${command} -n0 about.txt`)).toEqual([
        `${command}: invalid number of lines: '0'`,
      ])
      expect(outputLines(`${command} -n -1 about.txt`)).toEqual([
        `${command}: invalid number of lines: '-1'`,
      ])
      expect(outputLines(`${command} -n foo about.txt`)).toEqual([
        `${command}: invalid number of lines: 'foo'`,
      ])
      expect(outputLines(`${command} -n 1.5 about.txt`)).toEqual([
        `${command}: invalid number of lines: '1.5'`,
      ])
      expect(outputLines(`${command} -n +2 about.txt`)).toEqual([
        `${command}: invalid number of lines: '+2'`,
      ])
      expect(outputLines(`${command} foo`)).toEqual([
        `${command}: foo: No such file or directory`,
      ])
      expect(outputLines(`${command} -- -n`)).toEqual([
        `${command}: -n: No such file or directory`,
      ])
      expect(outputLines(`${command} projects`)).toEqual([
        `${command}: projects: Is a directory`,
      ])
      expect(outputLines(`${command} projects/`)).toEqual([
        `${command}: projects/: Is a directory`,
      ])
      expect(outputLines(`${command} about.txt/`)).toEqual([
        `${command}: about.txt/: Not a directory`,
      ])
      expect(outputLines(`${command} about.txt/extra`)).toEqual([
        `${command}: about.txt/extra: Not a directory`,
      ])
      expect(cwdAfter(`${command} nope`, 'projects')).toBe('projects')
      expect(cwdAfter(`${command} projects`)).toBe('')
      expect(outputLines(`${command} nope`).join('\n')).not.toContain(
        'coming soon',
      )
    }

    expect(outputLines('HEAD')).toEqual(['command not found: HEAD'])
    expect(outputLines('TAIL')).toEqual(['command not found: TAIL'])
  })

  it('lists head and tail in help and prints their manual pages', () => {
    const width = Math.max(...COMMANDS.map((command) => command.name.length))
    const lines = outputLines('help')

    expect(
      COMMANDS.find((command) => command.name === 'head')?.description,
    ).toBe('Print the first lines of a file')
    expect(
      COMMANDS.find((command) => command.name === 'tail')?.description,
    ).toBe('Print the last lines of a file')

    for (const name of ['head', 'tail'] as const) {
      const command = COMMANDS.find((entry) => entry.name === name)
      expect(lines).toContain(`${name.padEnd(width)}  ${command?.description}`)
    }
    expect(lines.map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const headPage = outputLines('man head')
    expect(headPage).toEqual(manCommand(['head']))
    expect(headPage).toContain('    head — Print the first lines of a file')
    expect(headPage).toContain('    head [-n lines] file...')

    const tailPage = outputLines('man tail')
    expect(tailPage).toEqual(manCommand(['tail']))
    expect(tailPage).toContain('    tail — Print the last lines of a file')
    expect(tailPage).toContain('    tail [-n lines] file...')
    expect(headPage.join('\n')).not.toContain('coming soon')
    expect(tailPage.join('\n')).not.toContain('coming soon')
  })
})

describe('grep', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  function matching(
    text: readonly string[],
    pattern: string,
    ignoreCase = false,
  ): string[] {
    const needle = ignoreCase ? pattern.toLowerCase() : pattern
    return text.filter((line) =>
      (ignoreCase ? line.toLowerCase() : line).includes(needle),
    )
  }

  function numbered(
    text: readonly string[],
    pattern: string,
    ignoreCase = false,
  ): string[] {
    const needle = ignoreCase ? pattern.toLowerCase() : pattern
    return text.flatMap((line, index) => {
      const haystack = ignoreCase ? line.toLowerCase() : line
      return haystack.includes(needle) ? [`${index + 1}:${line}`] : []
    })
  }

  function prefixed(path: string, lines: readonly string[]): string[] {
    return lines.map((line) => `${path}:${line}`)
  }

  it('prints lines that contain the pattern', () => {
    expect(runLine('grep Diogo about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'grep Diogo about.txt',
      cwd: '',
    })

    const aboutText = outputLines('cat about.txt')
    expect(aboutText.some((line) => line.includes('Diogo'))).toBe(true)
    expect(aboutText.some((line) => line.includes('Labs') && !line.startsWith('Labs'))).toBe(
      true,
    )
    expect(outputLines('grep Diogo about.txt')).toEqual(matching(aboutText, 'Diogo'))
    expect(outputLines('grep Labs about.txt')).toEqual(matching(aboutText, 'Labs'))
    expect(outputLines('grep (TMU) about.txt')).toEqual(matching(aboutText, '(TMU)'))
    expect(matching(aboutText, '(TMU)')).toHaveLength(1)

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      const sample = text.find((line) => line.trim() !== '') ?? ''
      const pattern = sample.trim().slice(0, 4)
      expect(pattern).not.toMatch(/\s/)
      expect(matching(text, pattern).length).toBeGreaterThan(0)
      expect(outputLines(`grep ${pattern} ${path}`)).toEqual(matching(text, pattern))
    }

    const projectText = outputLines('cat projects/code-racer.txt')
    expect(projectText.some((line) => line.includes('.'))).toBe(true)
    expect(projectText.some((line) => !line.includes('.'))).toBe(true)
    expect(outputLines('grep . projects/code-racer.txt')).toEqual(
      matching(projectText, '.'),
    )
    expect(outputLines('grep . projects/code-racer.txt').length).toBeLessThan(
      projectText.length,
    )

    const resumeText = outputLines('cat resume.txt')
    expect(resumeText).toContain('')
    expect(matching(resumeText, 'and').length).toBeGreaterThan(1)
    expect(outputLines('grep and resume.txt')).toEqual(matching(resumeText, 'and'))
    expect(outputLines('grep and resume.txt')).not.toContain('')
    expect(outputLines('grep   Diogo   about.txt')[0]).toBe(
      matching(aboutText, 'Diogo')[0],
    )
    expect(outputLines('grep Diogo about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('grep Diogo about.txt', 'projects')).toBe('projects')
    expect(themeAfter('grep Diogo about.txt', 'amber')).toBe('amber')
    expect(themeToStore('grep Diogo about.txt', 'amber')).toBeNull()
  })

  it('ignores case with -i and prefixes line numbers with -n', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    expect(aboutText.some((line) => line.includes('diogo'))).toBe(false)
    expect(matching(aboutText, 'diogo', true)).toEqual(matching(aboutText, 'Diogo'))

    expect(outputLines('grep diogo about.txt')).toEqual([])
    expect(outputLines('grep -i diogo about.txt')).toEqual(
      matching(aboutText, 'diogo', true),
    )
    expect(outputLines('grep -i DIOGO about.txt')).toEqual(
      matching(aboutText, 'Diogo'),
    )
    expect(outputLines('grep diogo -i about.txt')).toEqual(
      outputLines('grep -i diogo about.txt'),
    )
    expect(outputLines('grep -i toronto resume.txt')).toEqual(
      matching(resumeText, 'toronto', true),
    )
    expect(matching(resumeText, 'toronto', true).length).toBeGreaterThan(0)

    const numberedDiogo = numbered(aboutText, 'Diogo')
    expect(numberedDiogo).toEqual(['1:Diogo Ramos'])
    expect(outputLines('grep -n Diogo about.txt')).toEqual(numberedDiogo)
    expect(outputLines('grep -n Toronto about.txt')).toEqual(
      numbered(aboutText, 'Toronto'),
    )
    expect(numbered(aboutText, 'Toronto')[0]?.startsWith('2:')).toBe(true)
    expect(outputLines('grep -n -i diogo about.txt')).toEqual(
      numbered(aboutText, 'diogo', true),
    )
    expect(outputLines('grep -in diogo about.txt')).toEqual(
      numbered(aboutText, 'diogo', true),
    )
    expect(outputLines('grep -ni diogo about.txt')).toEqual(
      outputLines('grep -in diogo about.txt'),
    )
    expect(outputLines('grep Diogo about.txt -n')).toEqual(
      outputLines('grep -n Diogo about.txt'),
    )
    expect(outputLines('grep -n -- Diogo about.txt')).toEqual(numberedDiogo)
    expect(outputLines('  grep   -n   Diogo   about.txt  ')).toEqual(numberedDiogo)
    expect(runLine('  grep   -n   Diogo   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  grep   -n   Diogo   about.txt  ',
      cwd: '',
    })
  })

  it('prefixes each match with the path when several files are given', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    expect(matching(aboutText, 'Toronto').length).toBeGreaterThan(0)
    expect(matching(resumeText, 'Toronto').length).toBeGreaterThan(0)
    expect(matching(resumeText, 'Diogo')).toEqual([])

    expect(outputLines('grep Toronto about.txt')).toEqual(
      matching(aboutText, 'Toronto'),
    )
    expect(outputLines('grep Toronto about.txt resume.txt')).toEqual([
      ...prefixed('about.txt', matching(aboutText, 'Toronto')),
      ...prefixed('resume.txt', matching(resumeText, 'Toronto')),
    ])
    expect(outputLines('grep -n Toronto about.txt resume.txt')).toEqual([
      ...prefixed('about.txt', numbered(aboutText, 'Toronto')),
      ...prefixed('resume.txt', numbered(resumeText, 'Toronto')),
    ])
    expect(outputLines('grep -i toronto about.txt resume.txt')).toEqual([
      ...prefixed('about.txt', matching(aboutText, 'toronto', true)),
      ...prefixed('resume.txt', matching(resumeText, 'toronto', true)),
    ])
    expect(outputLines('grep Diogo resume.txt about.txt')).toEqual(
      prefixed('about.txt', matching(aboutText, 'Diogo')),
    )
    expect(outputLines('grep Diogo foo about.txt')).toEqual([
      'grep: foo: No such file or directory',
      ...prefixed('about.txt', matching(aboutText, 'Diogo')),
    ])
    expect(outputLines('grep zzzz about.txt resume.txt')).toEqual([])
  })

  it('prints nothing when nothing matches', () => {
    expect(outputLines('grep zzzz about.txt')).toEqual([])
    expect(outputLines('grep -n zzzz about.txt')).toEqual([])
    expect(outputLines('grep -i zzzz about.txt resume.txt')).toEqual([])
    expect(runLine('grep zzzz about.txt')).toEqual([
      { kind: 'echo', line: 'grep zzzz about.txt', cwd: '' },
    ])
  })

  it('resolves paths from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    const project = projects[0]
    const projectPath = `${project?.name}.txt`
    const projectText = outputLines(`cat projects/${projectPath}`)
    const pattern = 'code'
    expect(matching(projectText, pattern).length).toBeGreaterThan(0)

    expect(outputLines('grep Diogo ../about.txt', 'projects')).toEqual(
      matching(aboutText, 'Diogo'),
    )
    expect(outputLines('grep Diogo ~/about.txt', 'projects')).toEqual(
      matching(aboutText, 'Diogo'),
    )
    expect(outputLines('grep Diogo /about.txt', 'projects')).toEqual(
      matching(aboutText, 'Diogo'),
    )
    expect(outputLines('grep Diogo ./about.txt')).toEqual(
      matching(aboutText, 'Diogo'),
    )
    expect(outputLines(`grep ${pattern} ${projectPath}`, 'projects')).toEqual(
      matching(projectText, pattern),
    )
    expect(outputLines('grep Diogo about.txt', 'projects')).toEqual([
      'grep: about.txt: No such file or directory',
    ])
    expect(outputLines('grep Diogo projects/../about.txt')).toEqual(
      matching(aboutText, 'Diogo'),
    )
    expect(outputLines('grep -n Diogo ~/about.txt', 'projects')).toEqual(
      numbered(aboutText, 'Diogo'),
    )
    expect(cwdAfter('grep Diogo ../about.txt', 'projects')).toBe('projects')
  })

  it('reports a missing pattern, a missing path, and a directory', () => {
    expect(outputLines('grep')).toEqual(['usage: grep [-in] pattern file...'])
    expect(outputLines('grep -i')).toEqual(['usage: grep [-in] pattern file...'])
    expect(outputLines('grep -n')).toEqual(['usage: grep [-in] pattern file...'])
    expect(outputLines('grep -in')).toEqual(['usage: grep [-in] pattern file...'])
    expect(outputLines('grep --')).toEqual(['usage: grep [-in] pattern file...'])
    expect(outputLines('grep Diogo')).toEqual(['grep: missing operand'])
    expect(outputLines('grep -i Diogo')).toEqual(['grep: missing operand'])
    expect(outputLines('grep -n Diogo')).toEqual(['grep: missing operand'])
    expect(outputLines('grep -x Diogo about.txt')).toEqual([
      "grep: invalid option -- 'x'",
    ])
    expect(outputLines('grep -ix Diogo about.txt')).toEqual([
      "grep: invalid option -- 'x'",
    ])
    expect(outputLines('grep -n1 Diogo about.txt')).toEqual([
      "grep: invalid option -- '1'",
    ])
    expect(outputLines('grep Diogo foo')).toEqual([
      'grep: foo: No such file or directory',
    ])
    expect(outputLines('grep -- -n about.txt')).toEqual([])
    expect(outputLines('grep -- Diogo about.txt')).toEqual(
      matching(outputLines('cat about.txt'), 'Diogo'),
    )
    expect(outputLines('grep Diogo about.txt -- -n')).toEqual([
      ...prefixed('about.txt', matching(outputLines('cat about.txt'), 'Diogo')),
      'grep: -n: No such file or directory',
    ])
    expect(outputLines('grep Diogo projects')).toEqual([
      'grep: projects: Is a directory',
    ])
    expect(outputLines('grep Diogo projects/')).toEqual([
      'grep: projects/: Is a directory',
    ])
    expect(outputLines('grep Diogo about.txt/')).toEqual([
      'grep: about.txt/: Not a directory',
    ])
    expect(outputLines('grep Diogo about.txt/extra')).toEqual([
      'grep: about.txt/extra: Not a directory',
    ])
    expect(outputLines('grep Diogo missing-a missing-b')).toEqual([
      'grep: missing-a: No such file or directory',
      'grep: missing-b: No such file or directory',
    ])
    expect(outputLines('GREP')).toEqual(['command not found: GREP'])
    expect(cwdAfter('grep nope', 'projects')).toBe('projects')
    expect(cwdAfter('grep Diogo projects')).toBe('')
    expect(outputLines('grep Diogo nope').join('\n')).not.toContain('coming soon')
  })

  it('lists grep in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'grep')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print lines that match a pattern')
    expect(outputLines('help')).toContain(
      `${'grep'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man grep')
    expect(page).toEqual(manCommand(['grep']))
    expect(page).toContain('    grep — Print lines that match a pattern')
    expect(page).toContain('    grep [-in] pattern file...')
    expect(page.join('\n')).toContain('usage error')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('find', () => {
  const findUsage = 'usage: find [path] [-name pattern] [-type f|d]'

  function byName(names: readonly string[]): string[] {
    return [...names].sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0,
    )
  }

  function under(prefix: string, names: readonly string[]): string[] {
    return names.map((name) =>
      prefix.endsWith('/') ? `${prefix}${name}` : `${prefix}/${name}`,
    )
  }

  const projectNames = byName(projects.map((project) => project.name))
  const projectFiles = projectNames.map((name) => `${name}.txt`)
  const rootListing = [
    '.',
    './about.txt',
    './projects',
    ...under('./projects', projectFiles),
    './resume.txt',
  ]
  const textFiles = rootListing.filter((path) => path.endsWith('.txt'))

  it('lists every path under the current directory', () => {
    expect(projectNames).toEqual([
      'algo-visualizer',
      'code-racer',
      'pc-build-planner',
      'terminal-portfolio',
    ])
    expect(runLine('find')[0]).toEqual({ kind: 'echo', line: 'find', cwd: '' })

    const first = outputLines('find')
    expect(first).toEqual(rootListing)
    expect(outputLines('find')).toEqual(first)
    expect(outputLines('find .')).toEqual(rootListing)
    expect(first[0]).toBe('.')
    expect(first).toContain('./about.txt')
    expect(first).toContain('./projects')
    expect(first).toContain('./projects/code-racer.txt')
    expect(first.indexOf('./projects')).toBeLessThan(
      first.indexOf('./projects/code-racer.txt'),
    )
    expect(first.indexOf('./projects/code-racer.txt')).toBeLessThan(
      first.indexOf('./resume.txt'),
    )
    expect(outputLines('find ./')).toEqual(['./', ...rootListing.slice(1)])
    expect(outputLines('find /')).toEqual([
      '/',
      '/about.txt',
      '/projects',
      ...under('/projects', projectFiles),
      '/resume.txt',
    ])
    expect(outputLines('find ~')).toEqual([
      '~',
      '~/about.txt',
      '~/projects',
      ...under('~/projects', projectFiles),
      '~/resume.txt',
    ])
    expect(first.join('\n')).not.toContain('coming soon')
    expect(cwdAfter('find', 'projects')).toBe('projects')
    expect(themeAfter('find', 'amber')).toBe('amber')
    expect(themeToStore('find', 'amber')).toBeNull()
  })

  it('resolves a path argument from the current directory', () => {
    expect(outputLines('find projects')).toEqual([
      'projects',
      ...under('projects', projectFiles),
    ])
    expect(outputLines('find projects/')).toEqual([
      'projects/',
      ...under('projects/', projectFiles),
    ])
    expect(outputLines('find ./projects')).toEqual([
      './projects',
      ...under('./projects', projectFiles),
    ])
    expect(outputLines('find ~/projects')).toEqual([
      '~/projects',
      ...under('~/projects', projectFiles),
    ])
    expect(outputLines('find /projects')).toEqual([
      '/projects',
      ...under('/projects', projectFiles),
    ])
    expect(outputLines('find', 'projects')).toEqual([
      '.',
      ...under('.', projectFiles),
    ])
    expect(runLine('find', 'projects')[0]).toEqual({
      kind: 'echo',
      line: 'find',
      cwd: 'projects',
    })
    expect(outputLines('find ..', 'projects')).toEqual([
      '..',
      '../about.txt',
      '../projects',
      ...under('../projects', projectFiles),
      '../resume.txt',
    ])
    expect(outputLines('find ../projects', 'projects')).toEqual([
      '../projects',
      ...under('../projects', projectFiles),
    ])
    expect(outputLines('find ~/resume.txt', 'projects')).toEqual([
      '~/resume.txt',
    ])
    expect(outputLines('find ./about.txt')).toEqual(['./about.txt'])
    expect(outputLines('find about.txt')).toEqual(['about.txt'])
    expect(outputLines('find projects/../resume.txt')).toEqual([
      'projects/../resume.txt',
    ])
    expect(outputLines('find projects/code-racer.txt')).toEqual([
      'projects/code-racer.txt',
    ])
    expect(outputLines('find projects/..')).toEqual([
      'projects/..',
      ...rootListing.slice(1).map((path) => `projects/..${path.slice(1)}`),
    ])
    expect(cwdAfter('find ../projects', 'projects')).toBe('projects')
    expect(cwdAfter('find projects')).toBe('')
  })

  it('matches base names with * and ?', () => {
    expect(outputLines('find -name *.txt')).toEqual(textFiles)
    expect(outputLines('find -name *')).toEqual(rootListing)
    expect(outputLines('find -name about.txt')).toEqual(['./about.txt'])
    expect(outputLines('find -name About.txt')).toEqual([])
    expect(outputLines('find -name *.TXT')).toEqual([])
    expect(outputLines('find -name aboutXtxt')).toEqual([])
    expect(outputLines('find -name about?txt')).toEqual(['./about.txt'])
    expect(outputLines('find -name resume.tx?')).toEqual(['./resume.txt'])
    expect(outputLines('find -name resume.tx??')).toEqual([])
    expect(outputLines('find -name code-*.txt')).toEqual([
      './projects/code-racer.txt',
    ])
    expect(outputLines('find -name *racer*')).toEqual([
      './projects/code-racer.txt',
    ])
    expect(outputLines('find -name ????-racer.txt')).toEqual([
      './projects/code-racer.txt',
    ])
    expect(outputLines('find -name a*')).toEqual([
      './about.txt',
      './projects/algo-visualizer.txt',
    ])
    expect(outputLines('find -name *portfolio*')).toEqual([
      './projects/terminal-portfolio.txt',
    ])
    expect(outputLines('find -name projects/*')).toEqual([])
    expect(outputLines('find -name .')).toEqual(['.'])
    expect(outputLines('find ./ -name .')).toEqual(['./'])
    expect(outputLines('find / -name /')).toEqual(['/'])
    expect(outputLines('find ~ -name ~')).toEqual(['~'])
    expect(outputLines('find projects/ -name projects')).toEqual(['projects/'])
    expect(outputLines('find projects -name code-racer.txt')).toEqual([
      'projects/code-racer.txt',
    ])
    expect(outputLines('find -name code-racer.txt projects')).toEqual([
      'projects/code-racer.txt',
    ])
    expect(outputLines('find -name *.txt -- projects')).toEqual(
      under('projects', projectFiles),
    )
    expect(outputLines('find -name nope')).toEqual([])
    expect(runLine('find -name nope')).toEqual([
      { kind: 'echo', line: 'find -name nope', cwd: '' },
    ])
    expect(outputLines('  find   -name   *.txt  ')).toEqual(textFiles)
  })

  it('selects files or directories with -type and combines filters', () => {
    expect(outputLines('find -type f')).toEqual(textFiles)
    expect(outputLines('find -type f')).not.toContain('.')
    expect(outputLines('find -type f')).not.toContain('./projects')
    expect(outputLines('find -type d')).toEqual(['.', './projects'])
    expect(outputLines('find -type f -name *.txt')).toEqual(textFiles)
    expect(outputLines('find -name *.txt -type f')).toEqual(textFiles)
    expect(outputLines('find -type d -name projects')).toEqual(['./projects'])
    expect(outputLines('find -name projects -type d')).toEqual(['./projects'])
    expect(outputLines('find -name projects -type f')).toEqual([])
    expect(outputLines('find -type d -name *.txt')).toEqual([])
    expect(outputLines('find -name a* -type f')).toEqual([
      './about.txt',
      './projects/algo-visualizer.txt',
    ])
    expect(outputLines('find projects -type f')).toEqual(
      under('projects', projectFiles),
    )
    expect(outputLines('find projects -type d')).toEqual(['projects'])
    expect(outputLines('find -type f -name *.txt projects')).toEqual(
      under('projects', projectFiles),
    )
    expect(outputLines('find projects -name *.txt -type d')).toEqual([])
    expect(outputLines('find about.txt -type f')).toEqual(['about.txt'])
    expect(outputLines('find about.txt -type d')).toEqual([])
    expect(outputLines('find about.txt -type f -name about.txt')).toEqual([
      'about.txt',
    ])
    expect(outputLines('find -type d -type f')).toEqual(textFiles)
    expect(outputLines('find -type f -type d')).toEqual(['.', './projects'])
    expect(outputLines('find -name a* -name resume.txt')).toEqual([
      './resume.txt',
    ])
    expect(outputLines('find .. -type d', 'projects')).toEqual([
      '..',
      '../projects',
    ])
  })

  it('reports a missing path and a bad or missing option', () => {
    expect(outputLines('find nope')).toEqual([
      'find: nope: No such file or directory',
    ])
    expect(outputLines('find projects/missing')).toEqual([
      'find: projects/missing: No such file or directory',
    ])
    expect(outputLines('find about.txt/')).toEqual([
      'find: about.txt/: Not a directory',
    ])
    expect(outputLines('find about.txt/extra')).toEqual([
      'find: about.txt/extra: Not a directory',
    ])
    expect(outputLines('find ../missing', 'projects')).toEqual([
      'find: ../missing: No such file or directory',
    ])
    expect(outputLines('find -- -name')).toEqual([
      'find: -name: No such file or directory',
    ])
    expect(outputLines('find -name')).toEqual([findUsage])
    expect(outputLines('find -type')).toEqual([findUsage])
    expect(outputLines('find -name *.txt -type')).toEqual([findUsage])
    expect(outputLines('find -type x')).toEqual([findUsage])
    expect(outputLines('find -type F')).toEqual([findUsage])
    expect(outputLines('find -type file')).toEqual([findUsage])
    expect(outputLines('find -bogus')).toEqual([findUsage])
    expect(outputLines('find -n about.txt')).toEqual([findUsage])
    expect(outputLines('find nope -type x')).toEqual([findUsage])
    expect(outputLines('find . projects')).toEqual(['find: too many arguments'])
    expect(outputLines('find projects about.txt')).toEqual([
      'find: too many arguments',
    ])
    expect(outputLines('find -- -type f')).toEqual(['find: too many arguments'])
    expect(outputLines('FIND')).toEqual(['command not found: FIND'])
    expect(cwdAfter('find nope', 'projects')).toBe('projects')
    expect(cwdAfter('find -type x', 'projects')).toBe('projects')
    expect(cwdAfter('find . projects')).toBe('')
    expect(themeAfter('find -name', 'mono')).toBe('mono')
    expect(themeToStore('find nope', 'amber')).toBeNull()
    expect(outputLines('find nope').join('\n')).not.toContain('coming soon')
  })

  it('lists find in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'find')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('List paths under a directory')
    expect(outputLines('help')).toContain(
      `${'find'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man find')
    expect(page).toEqual(manCommand(['find']))
    expect(page).toContain('    find — List paths under a directory')
    expect(page).toContain('    find [path] [-name pattern] [-type f|d]')
    expect(page.join('\n')).toContain('usage error')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('sort', () => {
  function lexicographic(lines: readonly string[], reverse = false): string[] {
    return [...lines].sort((left, right) => {
      if (left === right) {
        return 0
      }
      const less = left < right
      return (reverse ? !less : less) ? -1 : 1
    })
  }

  function distinct(lines: readonly string[]): string[] {
    const unique: string[] = []
    for (const line of lines) {
      if (unique.at(-1) !== line) {
        unique.push(line)
      }
    }
    return unique
  }

  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('prints lines in lexicographic order', () => {
    expect(runLine('sort about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'sort about.txt',
      cwd: '',
    })

    const aboutText = outputLines('cat about.txt')
    expect(aboutText).toEqual([about.name, about.introduction, about.focus])
    expect(aboutText).not.toEqual(lexicographic(aboutText))
    expect(outputLines('sort about.txt')).toEqual([
      about.focus,
      about.name,
      about.introduction,
    ])
    expect(outputLines('sort about.txt')).toEqual(lexicographic(aboutText))

    const resumeText = outputLines('cat resume.txt')
    expect(resumeText).toContain('')
    expect(resumeText.filter((line) => line === '')).toHaveLength(1)
    expect(outputLines('sort resume.txt')).toEqual(lexicographic(resumeText))
    expect(outputLines('sort resume.txt')[0]).toBe('')
    expect(outputLines('sort resume.txt').filter((line) => line === '')).toEqual(
      resumeText.filter((line) => line === ''),
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`sort ${path}`)).toEqual(lexicographic(text))
    }

    const projectText = outputLines('cat projects/code-racer.txt')
    expect(projectText[0]?.startsWith('code-racer')).toBe(true)
    expect(projectText[1]?.trimStart().startsWith('https://')).toBe(true)
    expect(outputLines('sort projects/code-racer.txt')[0]?.trimStart()).toMatch(
      /^https:\/\//,
    )

    expect(outputLines('sort   about.txt')[0]).toBe(about.focus)
    expect(runLine('  sort   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  sort   about.txt  ',
      cwd: '',
    })
    expect(outputLines('sort about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('sort about.txt', 'projects')).toBe('projects')
    expect(themeAfter('sort about.txt', 'amber')).toBe('amber')
    expect(themeToStore('sort resume.txt', 'mono')).toBeNull()
  })

  it('reverses with -r and drops duplicate lines with -u', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    const reversedAbout = [...lexicographic(aboutText)].reverse()

    expect(outputLines('sort -r about.txt')).toEqual(lexicographic(aboutText, true))
    expect(outputLines('sort -r about.txt')).toEqual(reversedAbout)
    expect(outputLines('sort -r about.txt').at(-1)).toBe(about.focus)
    expect(outputLines('sort about.txt -r')).toEqual(
      outputLines('sort -r about.txt'),
    )
    expect(outputLines('sort -r -r about.txt')).toEqual(
      outputLines('sort -r about.txt'),
    )
    expect(outputLines('sort -r resume.txt').at(-1)).toBe('')

    expect(outputLines('sort -u about.txt')).toEqual(lexicographic(aboutText))
    expect(outputLines('sort -u resume.txt')).toEqual(
      distinct(lexicographic(resumeText)),
    )
    expect(outputLines('sort resume.txt resume.txt')).toEqual(
      lexicographic([...resumeText, ...resumeText]),
    )
    expect(
      outputLines('sort resume.txt resume.txt').filter((line) => line === ''),
    ).toHaveLength(2)
    expect(outputLines('sort -u resume.txt resume.txt')).toEqual(
      distinct(lexicographic([...resumeText, ...resumeText])),
    )
    expect(
      outputLines('sort -u resume.txt resume.txt').filter((line) => line === ''),
    ).toHaveLength(1)
    expect(outputLines('sort -u resume.txt resume.txt')).toHaveLength(
      resumeText.length,
    )
    expect(outputLines('sort -ru resume.txt resume.txt')).toEqual(
      distinct(lexicographic([...resumeText, ...resumeText], true)),
    )
    expect(outputLines('sort -ur resume.txt')).toEqual(
      outputLines('sort -ru resume.txt'),
    )
    expect(outputLines('sort -u -r resume.txt')).toEqual(
      outputLines('sort -ru resume.txt'),
    )
    expect(outputLines('sort -r -- resume.txt')).toEqual(
      outputLines('sort -r resume.txt'),
    )
    expect(outputLines('  sort   -u   resume.txt   resume.txt  ')).toEqual(
      outputLines('sort -u resume.txt resume.txt'),
    )
  })

  it('combines several files into one sorted list', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    const combined = lexicographic([...aboutText, ...resumeText])
    const separate = [...lexicographic(aboutText), ...lexicographic(resumeText)]

    expect(separate).not.toEqual(combined)
    expect(outputLines('sort about.txt resume.txt')).toEqual(combined)
    expect(outputLines('sort resume.txt about.txt')).toEqual(combined)
    expect(outputLines('sort -r about.txt resume.txt')).toEqual(
      lexicographic([...aboutText, ...resumeText], true),
    )
    expect(outputLines('sort foo about.txt')).toEqual([
      'sort: foo: No such file or directory',
      ...lexicographic(aboutText),
    ])
    expect(outputLines('sort missing-a missing-b')).toEqual([
      'sort: missing-a: No such file or directory',
      'sort: missing-b: No such file or directory',
    ])
    expect(outputLines('sort projects about.txt')).toEqual([
      'sort: projects: Is a directory',
      ...lexicographic(aboutText),
    ])
  })

  it('resolves paths from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    const project = projects[0]
    const projectPath = `${project?.name}.txt`
    const projectText = outputLines(`cat projects/${projectPath}`)

    expect(outputLines('sort -r ../about.txt', 'projects')).toEqual(
      lexicographic(aboutText, true),
    )
    expect(outputLines('sort ~/about.txt', 'projects')).toEqual(
      lexicographic(aboutText),
    )
    expect(outputLines('sort /about.txt', 'projects')).toEqual(
      lexicographic(aboutText),
    )
    expect(outputLines('sort ./about.txt')).toEqual(lexicographic(aboutText))
    expect(outputLines(`sort ${projectPath}`, 'projects')).toEqual(
      lexicographic(projectText),
    )
    expect(outputLines('sort about.txt', 'projects')).toEqual([
      'sort: about.txt: No such file or directory',
    ])
    expect(outputLines('sort projects/../about.txt')).toEqual(
      lexicographic(aboutText),
    )
    expect(outputLines('sort -u ~/resume.txt')).toEqual(
      distinct(lexicographic(outputLines('cat resume.txt'))),
    )
    expect(cwdAfter('sort ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('sort -r resume.txt', 'projects')).toBe('projects')
  })

  it('reports a missing path, a directory, and a bad option', () => {
    expect(outputLines('sort')).toEqual(['sort: missing operand'])
    expect(outputLines('sort -r')).toEqual(['sort: missing operand'])
    expect(outputLines('sort -u')).toEqual(['sort: missing operand'])
    expect(outputLines('sort -ru')).toEqual(['sort: missing operand'])
    expect(outputLines('sort --')).toEqual(['sort: missing operand'])
    expect(outputLines('sort -n about.txt')).toEqual([
      "sort: invalid option -- 'n'",
    ])
    expect(outputLines('sort -x about.txt')).toEqual([
      "sort: invalid option -- 'x'",
    ])
    expect(outputLines('sort -rx about.txt')).toEqual([
      "sort: invalid option -- 'x'",
    ])
    expect(outputLines('sort about.txt -n')).toEqual([
      "sort: invalid option -- 'n'",
    ])
    expect(outputLines('sort nope')).toEqual([
      'sort: nope: No such file or directory',
    ])
    expect(outputLines('sort -- -r')).toEqual([
      'sort: -r: No such file or directory',
    ])
    expect(outputLines('sort -- about.txt')).toEqual(
      lexicographic(outputLines('cat about.txt')),
    )
    expect(outputLines('sort projects')).toEqual([
      'sort: projects: Is a directory',
    ])
    expect(outputLines('sort projects/')).toEqual([
      'sort: projects/: Is a directory',
    ])
    expect(outputLines('sort about.txt/')).toEqual([
      'sort: about.txt/: Not a directory',
    ])
    expect(outputLines('sort about.txt/extra')).toEqual([
      'sort: about.txt/extra: Not a directory',
    ])
    expect(outputLines('sort nope nope')).toEqual([
      'sort: nope: No such file or directory',
      'sort: nope: No such file or directory',
    ])
    expect(outputLines('SORT')).toEqual(['command not found: SORT'])
    expect(cwdAfter('sort nope', 'projects')).toBe('projects')
    expect(cwdAfter('sort projects')).toBe('')
    expect(cwdAfter('sort -n about.txt', 'projects')).toBe('projects')
    expect(themeAfter('sort -x about.txt', 'mono')).toBe('mono')
    expect(themeToStore('sort about.txt', 'amber')).toBeNull()
    expect(outputLines('sort nope').join('\n')).not.toContain('coming soon')
  })

  it('lists sort in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'sort')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Sort lines of a file')
    expect(outputLines('help')).toContain(
      `${'sort'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man sort')
    expect(page).toEqual(manCommand(['sort']))
    expect(page).toContain('    sort — Sort lines of a file')
    expect(page).toContain('    sort [-ru] file...')
    expect(page.join('\n')).toContain('lexicographic')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('uniq', () => {
  function repeated(line: string, count: number): string[] {
    return Array.from({ length: count }, () => line)
  }

  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('collapses adjacent runs and keeps non-adjacent duplicates', () => {
    expect(collapseAdjacentLines([])).toEqual([])
    expect(collapseAdjacentLines(['only'])).toEqual(['only'])
    expect(collapseAdjacentLines(['a', 'a', 'b', 'b', 'b', 'a'])).toEqual([
      'a',
      'b',
      'a',
    ])
    expect(collapseAdjacentLines(['a', 'b', 'a'])).toEqual(['a', 'b', 'a'])
    expect(collapseAdjacentLines(['', '', 'x', ''])).toEqual(['', 'x', ''])
    expect(collapseAdjacentLines(['  indented', '  indented', 'other'])).toEqual([
      '  indented',
      'other',
    ])

    expect(runLine('uniq about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'uniq about.txt',
      cwd: '',
    })

    const aboutText = outputLines('cat about.txt')
    expect(aboutText).toEqual([about.name, about.introduction, about.focus])
    expect(aboutText).toEqual(collapseAdjacentLines(aboutText))
    expect(outputLines('uniq about.txt')).toEqual(aboutText)
    expect(outputLines('uniq about.txt')).toEqual(collapseAdjacentLines(aboutText))

    const resumeText = outputLines('cat resume.txt')
    expect(resumeText).toContain('')
    expect(resumeText.filter((line) => line === '')).toHaveLength(1)
    expect(outputLines('uniq resume.txt')).toEqual(resumeText)
    expect(outputLines('uniq resume.txt').filter((line) => line === '')).toEqual([
      '',
    ])

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`uniq ${path}`)).toEqual(collapseAdjacentLines(text))
      expect(outputLines(`uniq ${path}`)).toEqual(text)
    }

    expect(outputLines('uniq   about.txt')[0]).toBe(about.name)
    expect(runLine('  uniq   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  uniq   about.txt  ',
      cwd: '',
    })
    expect(outputLines('uniq about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('uniq about.txt', 'projects')).toBe('projects')
    expect(themeAfter('uniq about.txt', 'amber')).toBe('amber')
    expect(themeToStore('uniq resume.txt', 'mono')).toBeNull()
  })

  it('prefixes each run with a count in a seven-column field', () => {
    expect(collapseAdjacentLines(['a', 'a', 'b', 'a'], true)).toEqual([
      '      2 a',
      '      1 b',
      '      1 a',
    ])
    expect(collapseAdjacentLines(['', ''], true)).toEqual(['      2 '])
    expect(collapseAdjacentLines(['  indented'], true)).toEqual([
      '      1   indented',
    ])
    expect(collapseAdjacentLines(repeated('n', 10), true)).toEqual(['     10 n'])
    expect(collapseAdjacentLines(repeated('n', 100), true)).toEqual(['    100 n'])
    expect(collapseAdjacentLines(repeated('n', 10_000_000), true)).toEqual([
      '10000000 n',
    ])
    expect(collapseAdjacentLines(['a', 'a', 'b'], false)).toEqual(['a', 'b'])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('uniq -c about.txt')).toEqual([
      `      1 ${about.name}`,
      `      1 ${about.introduction}`,
      `      1 ${about.focus}`,
    ])
    expect(outputLines('uniq -c about.txt')).toEqual(
      collapseAdjacentLines(aboutText, true),
    )
    expect(outputLines('uniq about.txt -c')).toEqual(
      outputLines('uniq -c about.txt'),
    )
    expect(outputLines('uniq -c -c about.txt')).toEqual(
      outputLines('uniq -c about.txt'),
    )
    expect(outputLines('uniq -cc about.txt')).toEqual(
      outputLines('uniq -c about.txt'),
    )
    expect(outputLines('uniq -c -- about.txt')).toEqual(
      outputLines('uniq -c about.txt'),
    )

    const resumeText = outputLines('cat resume.txt')
    expect(outputLines('uniq -c resume.txt')).toEqual(
      collapseAdjacentLines(resumeText, true),
    )
    expect(outputLines('uniq -c resume.txt')).toContain('      1 ')
    expect(
      outputLines('uniq -c resume.txt').filter((line) => line === '      1 '),
    ).toHaveLength(1)
    expect(outputLines('uniq -c resume.txt')[1]?.endsWith(resumeText[1] ?? '')).toBe(
      true,
    )
    expect(outputLines('  uniq   -c   resume.txt  ')).toEqual(
      outputLines('uniq -c resume.txt'),
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`uniq -c ${path}`)).toEqual(
        collapseAdjacentLines(text, true),
      )
    }
  })

  it('resolves paths from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    const project = projects[0]
    const projectPath = `${project?.name}.txt`
    const projectText = outputLines(`cat projects/${projectPath}`)

    expect(outputLines('uniq ../about.txt', 'projects')).toEqual(aboutText)
    expect(outputLines('uniq -c ../about.txt', 'projects')).toEqual(
      collapseAdjacentLines(aboutText, true),
    )
    expect(outputLines('uniq ~/about.txt', 'projects')).toEqual(aboutText)
    expect(outputLines('uniq /about.txt', 'projects')).toEqual(aboutText)
    expect(outputLines('uniq ./about.txt')).toEqual(aboutText)
    expect(outputLines(`uniq ${projectPath}`, 'projects')).toEqual(projectText)
    expect(outputLines(`uniq -c ${projectPath}`, 'projects')).toEqual(
      collapseAdjacentLines(projectText, true),
    )
    expect(outputLines('uniq about.txt', 'projects')).toEqual([
      'uniq: about.txt: No such file or directory',
    ])
    expect(outputLines('uniq projects/../about.txt')).toEqual(aboutText)
    expect(outputLines('uniq -c ~/resume.txt')).toEqual(
      collapseAdjacentLines(outputLines('cat resume.txt'), true),
    )
    expect(cwdAfter('uniq ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('uniq -c resume.txt', 'projects')).toBe('projects')
  })

  it('reports a missing path, a directory, and a bad option', () => {
    expect(outputLines('uniq')).toEqual(['uniq: missing operand'])
    expect(outputLines('uniq -c')).toEqual(['uniq: missing operand'])
    expect(outputLines('uniq --')).toEqual(['uniq: missing operand'])
    expect(outputLines('uniq about.txt resume.txt')).toEqual([
      'uniq: too many arguments',
    ])
    expect(outputLines('uniq -c about.txt resume.txt')).toEqual([
      'uniq: too many arguments',
    ])
    expect(outputLines('uniq -n about.txt')).toEqual([
      "uniq: invalid option -- 'n'",
    ])
    expect(outputLines('uniq -x about.txt')).toEqual([
      "uniq: invalid option -- 'x'",
    ])
    expect(outputLines('uniq -cx about.txt')).toEqual([
      "uniq: invalid option -- 'x'",
    ])
    expect(outputLines('uniq -xc about.txt')).toEqual([
      "uniq: invalid option -- 'x'",
    ])
    expect(outputLines('uniq about.txt -n')).toEqual([
      "uniq: invalid option -- 'n'",
    ])
    expect(outputLines('uniq nope')).toEqual([
      'uniq: nope: No such file or directory',
    ])
    expect(outputLines('uniq -- -c')).toEqual([
      'uniq: -c: No such file or directory',
    ])
    expect(outputLines('uniq -- about.txt')).toEqual(
      outputLines('cat about.txt'),
    )
    expect(outputLines('uniq projects')).toEqual([
      'uniq: projects: Is a directory',
    ])
    expect(outputLines('uniq projects/')).toEqual([
      'uniq: projects/: Is a directory',
    ])
    expect(outputLines('uniq -c projects')).toEqual([
      'uniq: projects: Is a directory',
    ])
    expect(outputLines('uniq about.txt/')).toEqual([
      'uniq: about.txt/: Not a directory',
    ])
    expect(outputLines('uniq about.txt/extra')).toEqual([
      'uniq: about.txt/extra: Not a directory',
    ])
    expect(outputLines('UNIQ')).toEqual(['command not found: UNIQ'])
    expect(cwdAfter('uniq nope', 'projects')).toBe('projects')
    expect(cwdAfter('uniq projects')).toBe('')
    expect(cwdAfter('uniq -n about.txt', 'projects')).toBe('projects')
    expect(themeAfter('uniq -x about.txt', 'mono')).toBe('mono')
    expect(themeToStore('uniq about.txt', 'amber')).toBeNull()
    expect(outputLines('uniq nope').join('\n')).not.toContain('coming soon')
  })

  it('lists uniq in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'uniq')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Collapse adjacent duplicate lines')
    expect(outputLines('help')).toContain(
      `${'uniq'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man uniq')
    expect(page).toEqual(manCommand(['uniq']))
    expect(page).toContain('    uniq — Collapse adjacent duplicate lines')
    expect(page).toContain('    uniq [-c] file')
    expect(page.join('\n')).toContain('seven columns')
    expect(page.join('\n')).toContain('adjacent')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('nl', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('numbers every line, including blanks, in a six-column field', () => {
    expect(numberLines([])).toEqual([])
    expect(numberLines(['only'])).toEqual(['     1\tonly'])
    expect(numberLines(['  indented', ''])).toEqual([
      '     1\t  indented',
      '     2\t',
    ])
    expect(numberLines(['a', 'b'], 3)).toEqual(['     3\ta', '     4\tb'])
    expect(numberLines(['a'], 999_999)[0]?.slice(0, nlNumberWidth)).toBe(
      '999999',
    )
    expect(numberLines(['a'], 1_000_000)).toEqual(['1000000\ta'])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('nl about.txt')).toEqual(numberLines(aboutText))
    expect(outputLines('nl about.txt')[0]).toBe(`     1\t${about.name}`)
    expect(outputLines('nl   about.txt')[0]).toBe(`     1\t${about.name}`)
    expect(runLine('  nl   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  nl   about.txt  ',
      cwd: '',
    })
    expect(outputLines('nl about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('nl about.txt', 'projects')).toBe('projects')
    expect(themeAfter('nl about.txt', 'amber')).toBe('amber')
    expect(themeToStore('nl resume.txt', 'mono')).toBeNull()

    const resumeText = outputLines('cat resume.txt')
    const blank = resumeText.findIndex((line) => line === '')
    expect(blank).toBeGreaterThan(0)
    expect(outputLines('nl resume.txt')).toEqual(numberLines(resumeText))
    expect(outputLines('nl resume.txt')[blank]).toBe(
      `${String(blank + 1).padStart(nlNumberWidth)}\t`,
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`nl ${path}`)).toEqual(numberLines(text))
    }
  })

  it('continues one sequence across files and skips a bad path', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('nl about.txt resume.txt')).toEqual([
      ...numberLines(aboutText),
      ...numberLines(resumeText, aboutText.length + 1),
    ])
    expect(outputLines('nl about.txt projects resume.txt')).toEqual([
      ...numberLines(aboutText),
      'nl: projects: Is a directory',
      ...numberLines(resumeText, aboutText.length + 1),
    ])
    expect(outputLines('nl nope about.txt')).toEqual([
      'nl: nope: No such file or directory',
      ...numberLines(aboutText),
    ])
    expect(outputLines('  nl   about.txt   resume.txt  ')).toEqual(
      outputLines('nl about.txt resume.txt'),
    )
  })

  it('resolves a path from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('nl ../about.txt', 'projects')).toEqual(
      numberLines(aboutText),
    )
    expect(outputLines('nl ~/about.txt')).toEqual(numberLines(aboutText))
    expect(outputLines('nl projects/../about.txt')).toEqual(
      numberLines(aboutText),
    )
    expect(outputLines('nl ~/resume.txt', 'projects')).toEqual(
      numberLines(outputLines('cat resume.txt')),
    )
    expect(cwdAfter('nl ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('nl nope', 'projects')).toBe('projects')
  })

  it('numbers piped input when no path is given', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cat about.txt | nl')).toEqual(numberLines(aboutText))
    expect(outputLines('echo hello | nl')).toEqual(numberLines(['hello']))
    expect(outputLines('echo | nl')).toEqual(numberLines(['']))
    expect(outputLines('ls | nl')).toEqual(numberLines(outputLines('ls')))
    expect(outputLines('grep nope about.txt | nl')).toEqual([])
    expect(outputLines('echo nope | nl about.txt')).toEqual(
      outputLines('nl about.txt'),
    )
    expect(outputLines('cat about.txt | nl | nl')).toEqual(
      numberLines(numberLines(aboutText)),
    )
    expect(outputLines('nl nope | wc -l')).toEqual([
      'nl: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | nl -x')).toEqual([
      "nl: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | nl', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | nl', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | nl', 'amber')).toBeNull()
  })

  it('reports a missing path, a directory, and a bad option', () => {
    expect(outputLines('nl')).toEqual(['nl: missing operand'])
    expect(outputLines('nl --')).toEqual(['nl: missing operand'])
    expect(outputLines('nl -n about.txt')).toEqual([
      "nl: invalid option -- 'n'",
    ])
    expect(outputLines('nl -ba about.txt')).toEqual([
      "nl: invalid option -- 'b'",
    ])
    expect(outputLines('nl about.txt -n')).toEqual([
      "nl: invalid option -- 'n'",
    ])
    expect(outputLines('nl nope')).toEqual([
      'nl: nope: No such file or directory',
    ])
    expect(outputLines('nl -- -n')).toEqual([
      'nl: -n: No such file or directory',
    ])
    expect(outputLines('nl -- about.txt')).toEqual(outputLines('nl about.txt'))
    expect(outputLines('nl projects')).toEqual(['nl: projects: Is a directory'])
    expect(outputLines('nl projects/')).toEqual([
      'nl: projects/: Is a directory',
    ])
    expect(outputLines('nl about.txt/')).toEqual([
      'nl: about.txt/: Not a directory',
    ])
    expect(outputLines('nl about.txt/extra')).toEqual([
      'nl: about.txt/extra: Not a directory',
    ])
    expect(outputLines('NL')).toEqual(['command not found: NL'])
    expect(cwdAfter('nl -n about.txt', 'projects')).toBe('projects')
    expect(themeAfter('nl -x about.txt', 'mono')).toBe('mono')
    expect(themeToStore('nl about.txt', 'amber')).toBeNull()
    expect(outputLines('nl nope').join('\n')).not.toContain('coming soon')
  })

  it('lists nl in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'nl')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Number the lines of a file')
    expect(outputLines('help')).toContain(
      `${'nl'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man nl')
    expect(page).toEqual(manCommand(['nl']))
    expect(page).toContain('    nl — Number the lines of a file')
    expect(page).toContain('    nl [file...]')
    expect(page.join('\n')).toContain('six columns')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('rev', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('reverses the characters of every line and keeps the line order', () => {
    expect(reverseLines([])).toEqual([])
    expect(reverseLines([''])).toEqual([''])
    expect(reverseLines(['ab', '  a', 'a  '])).toEqual(['ba', 'a  ', '  a'])
    expect(reverseLines(['café', 'a😀b'])).toEqual(['éfac', 'b😀a'])
    expect(reverseLines(reverseLines(['hello world']))).toEqual(['hello world'])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('rev about.txt')).toEqual(reverseLines(aboutText))
    expect(outputLines('rev about.txt')[0]).toBe(
      [...about.name].reverse().join(''),
    )
    expect(outputLines('rev about.txt').at(-1)).toBe(
      [...about.focus].reverse().join(''),
    )
    expect(outputLines('rev   about.txt')[0]).toBe(
      [...about.name].reverse().join(''),
    )
    expect(runLine('  rev   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  rev   about.txt  ',
      cwd: '',
    })
    expect(outputLines('rev about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('rev about.txt', 'projects')).toBe('projects')
    expect(themeAfter('rev about.txt', 'amber')).toBe('amber')
    expect(themeToStore('rev resume.txt', 'mono')).toBeNull()

    const resumeText = outputLines('cat resume.txt')
    const blank = resumeText.findIndex((line) => line === '')
    const indented = resumeText.find(
      (line) => line.startsWith('  ') && line.trim() !== '',
    )
    expect(blank).toBeGreaterThan(0)
    expect(indented?.startsWith('  ')).toBe(true)
    expect(outputLines('rev resume.txt')).toEqual(reverseLines(resumeText))
    expect(outputLines('rev resume.txt')[blank]).toBe('')
    expect(outputLines('rev resume.txt')).toContain(
      [...(indented ?? '')].reverse().join(''),
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`rev ${path}`)).toEqual(reverseLines(text))
      expect(outputLines(`rev ${path} | rev`)).toEqual(text)
    }
  })

  it('prints several files in order and keeps going after a bad path', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('rev about.txt resume.txt')).toEqual([
      ...reverseLines(aboutText),
      ...reverseLines(resumeText),
    ])
    expect(outputLines('rev resume.txt about.txt')).toEqual([
      ...reverseLines(resumeText),
      ...reverseLines(aboutText),
    ])
    expect(outputLines('rev about.txt projects resume.txt')).toEqual([
      ...reverseLines(aboutText),
      'rev: projects: Is a directory',
      ...reverseLines(resumeText),
    ])
    expect(outputLines('rev nope about.txt')).toEqual([
      'rev: nope: No such file or directory',
      ...reverseLines(aboutText),
    ])
    expect(outputLines('  rev   about.txt   resume.txt  ')).toEqual(
      outputLines('rev about.txt resume.txt'),
    )
  })

  it('resolves a path from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('rev ../about.txt', 'projects')).toEqual(
      reverseLines(aboutText),
    )
    expect(outputLines('rev ~/about.txt')).toEqual(reverseLines(aboutText))
    expect(outputLines('rev /about.txt', 'projects')).toEqual(
      reverseLines(aboutText),
    )
    expect(outputLines('rev projects/../about.txt')).toEqual(
      reverseLines(aboutText),
    )
    expect(outputLines('rev ~/resume.txt', 'projects')).toEqual(
      reverseLines(outputLines('cat resume.txt')),
    )
    expect(outputLines('rev about.txt', 'projects')).toEqual([
      'rev: about.txt: No such file or directory',
    ])
    expect(cwdAfter('rev ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('rev nope', 'projects')).toBe('projects')
  })

  it('reverses piped input when no path is given', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cat about.txt | rev')).toEqual(reverseLines(aboutText))
    expect(outputLines('cat about.txt | rev | rev')).toEqual(aboutText)
    expect(outputLines('echo hello | rev')).toEqual(['olleh'])
    expect(outputLines('echo hello world | rev')).toEqual(['dlrow olleh'])
    expect(outputLines('echo | rev')).toEqual([''])
    expect(outputLines('ls | rev')).toEqual(reverseLines(outputLines('ls')))
    expect(outputLines('grep nope about.txt | rev')).toEqual([])
    expect(outputLines('echo nope | rev about.txt')).toEqual(
      outputLines('rev about.txt'),
    )
    expect(outputLines('rev about.txt projects | wc -l')).toEqual([
      ...reverseLines(aboutText),
      'rev: projects: Is a directory',
    ])
    expect(outputLines('rev nope | wc -l')).toEqual([
      'rev: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | rev -x')).toEqual([
      "rev: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | rev', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | rev', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | rev', 'amber')).toBeNull()
  })

  it('reports a missing path, a directory, and a bad option', () => {
    expect(outputLines('rev')).toEqual(['rev: missing operand'])
    expect(outputLines('rev --')).toEqual(['rev: missing operand'])
    expect(outputLines('rev -n about.txt')).toEqual([
      "rev: invalid option -- 'n'",
    ])
    expect(outputLines('rev -ba about.txt')).toEqual([
      "rev: invalid option -- 'b'",
    ])
    expect(outputLines('rev about.txt -n')).toEqual([
      "rev: invalid option -- 'n'",
    ])
    expect(outputLines('rev nope')).toEqual([
      'rev: nope: No such file or directory',
    ])
    expect(outputLines('rev -- -n')).toEqual([
      'rev: -n: No such file or directory',
    ])
    expect(outputLines('rev -- about.txt')).toEqual(outputLines('rev about.txt'))
    expect(outputLines('rev projects')).toEqual([
      'rev: projects: Is a directory',
    ])
    expect(outputLines('rev projects/')).toEqual([
      'rev: projects/: Is a directory',
    ])
    expect(outputLines('rev about.txt/')).toEqual([
      'rev: about.txt/: Not a directory',
    ])
    expect(outputLines('rev about.txt/extra')).toEqual([
      'rev: about.txt/extra: Not a directory',
    ])
    expect(outputLines('REV')).toEqual(['command not found: REV'])
    expect(cwdAfter('rev -n about.txt', 'projects')).toBe('projects')
    expect(themeAfter('rev -x about.txt', 'mono')).toBe('mono')
    expect(themeToStore('rev about.txt', 'amber')).toBeNull()
    expect(outputLines('rev nope').join('\n')).not.toContain('coming soon')
  })

  it('lists rev in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'rev')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Reverse the characters in each line')
    expect(outputLines('help')).toContain(
      `${'rev'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man rev')
    expect(page).toEqual(manCommand(['rev']))
    expect(page).toContain('    rev — Reverse the characters in each line')
    expect(page).toContain('    rev [file...]')
    expect(page.join('\n')).toContain('characters reversed')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('tac', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('prints the lines of a file in reverse order and keeps each line', () => {
    const original = ['ab', '  a', 'a  ']
    expect(reverseLineOrder([])).toEqual([])
    expect(reverseLineOrder([''])).toEqual([''])
    expect(reverseLineOrder(original)).toEqual(['a  ', '  a', 'ab'])
    expect(original).toEqual(['ab', '  a', 'a  '])
    expect(reverseLineOrder(['café', 'a😀b'])).toEqual(['a😀b', 'café'])
    expect(reverseLineOrder(reverseLineOrder(['hello world']))).toEqual([
      'hello world',
    ])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('tac about.txt')).toEqual(reverseLineOrder(aboutText))
    expect(outputLines('tac about.txt')[0]).toBe(about.focus)
    expect(outputLines('tac about.txt').at(-1)).toBe(about.name)
    expect(outputLines('tac about.txt')).toContain(about.name)
    expect(outputLines('tac   about.txt')[0]).toBe(about.focus)
    expect(runLine('  tac   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  tac   about.txt  ',
      cwd: '',
    })
    expect(outputLines('tac about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('tac about.txt', 'projects')).toBe('projects')
    expect(themeAfter('tac about.txt', 'amber')).toBe('amber')
    expect(themeToStore('tac resume.txt', 'mono')).toBeNull()

    const resumeText = outputLines('cat resume.txt')
    const blank = resumeText.findIndex((line) => line === '')
    const indented = resumeText.find(
      (line) => line.startsWith('  ') && line.trim() !== '',
    )
    expect(blank).toBeGreaterThan(0)
    expect(indented?.startsWith('  ')).toBe(true)
    expect(outputLines('tac resume.txt')).toEqual(reverseLineOrder(resumeText))
    expect(outputLines('tac resume.txt')[resumeText.length - 1 - blank]).toBe(
      '',
    )
    expect(outputLines('tac resume.txt')).toContain(indented)

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`tac ${path}`)).toEqual(reverseLineOrder(text))
      expect(outputLines(`tac ${path} | tac`)).toEqual(text)
    }
  })

  it('prints several files in order, each reversed, and keeps going after a bad path', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('tac about.txt resume.txt')).toEqual([
      ...reverseLineOrder(aboutText),
      ...reverseLineOrder(resumeText),
    ])
    expect(outputLines('tac about.txt resume.txt')).not.toEqual(
      reverseLineOrder([...aboutText, ...resumeText]),
    )
    expect(outputLines('tac resume.txt about.txt')).toEqual([
      ...reverseLineOrder(resumeText),
      ...reverseLineOrder(aboutText),
    ])
    expect(outputLines('tac about.txt projects resume.txt')).toEqual([
      ...reverseLineOrder(aboutText),
      'tac: projects: Is a directory',
      ...reverseLineOrder(resumeText),
    ])
    expect(outputLines('tac nope about.txt')).toEqual([
      'tac: nope: No such file or directory',
      ...reverseLineOrder(aboutText),
    ])
    expect(outputLines('  tac   about.txt   resume.txt  ')).toEqual(
      outputLines('tac about.txt resume.txt'),
    )
  })

  it('resolves a path from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('tac ../about.txt', 'projects')).toEqual(
      reverseLineOrder(aboutText),
    )
    expect(outputLines('tac ~/about.txt')).toEqual(reverseLineOrder(aboutText))
    expect(outputLines('tac /about.txt', 'projects')).toEqual(
      reverseLineOrder(aboutText),
    )
    expect(outputLines('tac projects/../about.txt')).toEqual(
      reverseLineOrder(aboutText),
    )
    expect(outputLines('tac ~/resume.txt', 'projects')).toEqual(
      reverseLineOrder(outputLines('cat resume.txt')),
    )
    expect(outputLines('tac about.txt', 'projects')).toEqual([
      'tac: about.txt: No such file or directory',
    ])
    expect(cwdAfter('tac ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('tac nope', 'projects')).toBe('projects')
  })

  it('reverses piped input when no path is given', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cat about.txt | tac')).toEqual(
      reverseLineOrder(aboutText),
    )
    expect(outputLines('cat about.txt | tac | tac')).toEqual(aboutText)
    expect(outputLines('echo hello | tac')).toEqual(['hello'])
    expect(outputLines('echo hello world | tac')).toEqual(['hello world'])
    expect(outputLines('echo | tac')).toEqual([''])
    expect(outputLines('ls | tac')).toEqual(reverseLineOrder(outputLines('ls')))
    expect(outputLines('grep nope about.txt | tac')).toEqual([])
    expect(outputLines('echo nope | tac about.txt')).toEqual(
      outputLines('tac about.txt'),
    )
    expect(outputLines('tac about.txt projects | wc -l')).toEqual([
      ...reverseLineOrder(aboutText),
      'tac: projects: Is a directory',
    ])
    expect(outputLines('tac nope | wc -l')).toEqual([
      'tac: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | tac -x')).toEqual([
      "tac: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | tac', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | tac', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | tac', 'amber')).toBeNull()
  })

  it('reports a missing path, a directory, and a bad option', () => {
    expect(outputLines('tac')).toEqual(['tac: missing operand'])
    expect(outputLines('tac --')).toEqual(['tac: missing operand'])
    expect(outputLines('tac -n about.txt')).toEqual([
      "tac: invalid option -- 'n'",
    ])
    expect(outputLines('tac -ba about.txt')).toEqual([
      "tac: invalid option -- 'b'",
    ])
    expect(outputLines('tac about.txt -n')).toEqual([
      "tac: invalid option -- 'n'",
    ])
    expect(outputLines('tac nope')).toEqual([
      'tac: nope: No such file or directory',
    ])
    expect(outputLines('tac -- -n')).toEqual([
      'tac: -n: No such file or directory',
    ])
    expect(outputLines('tac -- about.txt')).toEqual(outputLines('tac about.txt'))
    expect(outputLines('tac projects')).toEqual([
      'tac: projects: Is a directory',
    ])
    expect(outputLines('tac projects/')).toEqual([
      'tac: projects/: Is a directory',
    ])
    expect(outputLines('tac about.txt/')).toEqual([
      'tac: about.txt/: Not a directory',
    ])
    expect(outputLines('tac about.txt/extra')).toEqual([
      'tac: about.txt/extra: Not a directory',
    ])
    expect(outputLines('TAC')).toEqual(['command not found: TAC'])
    expect(cwdAfter('tac -n about.txt', 'projects')).toBe('projects')
    expect(themeAfter('tac -x about.txt', 'mono')).toBe('mono')
    expect(themeToStore('tac about.txt', 'amber')).toBeNull()
    expect(outputLines('tac nope').join('\n')).not.toContain('coming soon')
  })

  it('lists tac in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'tac')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Reverse the order of the lines')
    expect(outputLines('help')).toContain(
      `${'tac'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man tac')
    expect(page).toEqual(manCommand(['tac']))
    expect(page).toContain('    tac — Reverse the order of the lines')
    expect(page).toContain('    tac [file...]')
    expect(page.join('\n')).toContain('last line first')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

function cutSpans(list: string): CutSpan[] {
  const parsed = parseCutList(list)
  if (!parsed.ok) {
    throw new Error(`invalid list ${list}`)
  }
  return parsed.spans
}

function charactersOf(lines: readonly string[], list: string): string[] {
  const spans = cutSpans(list)
  return lines.map((line) => cutCharacters(line, spans))
}

function fieldsOf(
  lines: readonly string[],
  list: string,
  delimiter: string,
  suppress = false,
): string[] {
  const spans = cutSpans(list)
  const cut: string[] = []
  for (const line of lines) {
    const fields = cutFields(line, spans, delimiter, suppress)
    if (fields !== null) {
      cut.push(fields)
    }
  }
  return cut
}

describe('cut', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('parses 1-based lists and rejects zero, reversed, and non-integer ranges', () => {
    expect(parseCutList('2')).toEqual({
      ok: true,
      spans: [{ start: 2, end: 2 }],
    })
    expect(parseCutList('1,3')).toEqual({
      ok: true,
      spans: [
        { start: 1, end: 1 },
        { start: 3, end: 3 },
      ],
    })
    expect(parseCutList('2-4')).toEqual({
      ok: true,
      spans: [{ start: 2, end: 4 }],
    })
    expect(parseCutList('2-')).toEqual({
      ok: true,
      spans: [{ start: 2, end: null }],
    })
    expect(parseCutList('-3')).toEqual({
      ok: true,
      spans: [{ start: 1, end: 3 }],
    })
    expect(parseCutList('01')).toEqual({
      ok: true,
      spans: [{ start: 1, end: 1 }],
    })
    expect(parseCutList('2-2')).toEqual({
      ok: true,
      spans: [{ start: 2, end: 2 }],
    })
    expect(parseCutList('1,3-5,8-')).toEqual({
      ok: true,
      spans: [
        { start: 1, end: 1 },
        { start: 3, end: 5 },
        { start: 8, end: null },
      ],
    })
    expect(parseCutList('9007199254740991').ok).toBe(true)

    expect(parseCutList('0')).toEqual({ ok: false, token: '0' })
    expect(parseCutList('00')).toEqual({ ok: false, token: '00' })
    expect(parseCutList('0-2')).toEqual({ ok: false, token: '0-2' })
    expect(parseCutList('-0')).toEqual({ ok: false, token: '-0' })
    expect(parseCutList('2-0')).toEqual({ ok: false, token: '2-0' })
    expect(parseCutList('4-2')).toEqual({ ok: false, token: '4-2' })
    expect(parseCutList('a')).toEqual({ ok: false, token: 'a' })
    expect(parseCutList('1.5')).toEqual({ ok: false, token: '1.5' })
    expect(parseCutList('1a')).toEqual({ ok: false, token: '1a' })
    expect(parseCutList('-')).toEqual({ ok: false, token: '-' })
    expect(parseCutList('2-4-6')).toEqual({ ok: false, token: '2-4-6' })
    expect(parseCutList('--1')).toEqual({ ok: false, token: '--1' })
    expect(parseCutList('1,')).toEqual({ ok: false, token: '1,' })
    expect(parseCutList(',1')).toEqual({ ok: false, token: ',1' })
    expect(parseCutList('1,,2')).toEqual({ ok: false, token: '1,,2' })
    expect(parseCutList('')).toEqual({ ok: false, token: '' })
    expect(parseCutList('1,0')).toEqual({ ok: false, token: '0' })
    expect(parseCutList('1,4-2')).toEqual({ ok: false, token: '4-2' })
    expect(parseCutList('9007199254740993')).toEqual({
      ok: false,
      token: '9007199254740993',
    })
  })

  it('selects characters once, from left to right', () => {
    expect(cutCharacters('abcd', cutSpans('2'))).toBe('b')
    expect(cutCharacters('abcd', cutSpans('1,3'))).toBe('ac')
    expect(cutCharacters('abcd', cutSpans('3,1'))).toBe('ac')
    expect(cutCharacters('abcd', cutSpans('2-4'))).toBe('bcd')
    expect(cutCharacters('abcd', cutSpans('2-'))).toBe('bcd')
    expect(cutCharacters('abcd', cutSpans('-3'))).toBe('abc')
    expect(cutCharacters('abcd', cutSpans('1-3,2-4'))).toBe('abcd')
    expect(cutCharacters('abcd', cutSpans('4,4,2'))).toBe('bd')
    expect(cutCharacters('abcd', cutSpans('5'))).toBe('')
    expect(cutCharacters('abcd', cutSpans('5-'))).toBe('')
    expect(cutCharacters('abcd', cutSpans('5-7'))).toBe('')
    expect(cutCharacters('', cutSpans('1-'))).toBe('')
    expect(cutCharacters('ab', cutSpans('01'))).toBe('a')
    expect(cutCharacters('café', cutSpans('4'))).toBe('é')
    expect(cutCharacters('café', cutSpans('1-3'))).toBe('caf')
    expect(cutCharacters('a😀b', cutSpans('2'))).toBe('😀')
    expect(cutCharacters('a😀b', cutSpans('1,3'))).toBe('ab')

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cut -c 1 about.txt')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('cut -c1 about.txt')).toEqual(charactersOf(aboutText, '1'))
    expect(outputLines('cut -c 1,3 about.txt')).toEqual(
      charactersOf(aboutText, '1,3'),
    )
    expect(outputLines('cut -c 3,1 about.txt')).toEqual(
      charactersOf(aboutText, '1,3'),
    )
    expect(outputLines('cut -c 2-4 about.txt')).toEqual(
      charactersOf(aboutText, '2-4'),
    )
    expect(outputLines('cut -c 1- about.txt')).toEqual(aboutText)
    expect(outputLines('cut -c -2 about.txt')).toEqual(
      charactersOf(aboutText, '-2'),
    )
    expect(outputLines('cut   -c   2-4   about.txt')).toEqual(
      charactersOf(aboutText, '2-4'),
    )
    expect(outputLines('cut about.txt -c 1')).toEqual(
      outputLines('cut -c 1 about.txt'),
    )
    expect(outputLines('cut -c 1 about.txt')[0]).toBe(about.name.slice(0, 1))
    expect(runLine('  cut  -c  1  about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  cut  -c  1  about.txt  ',
      cwd: '',
    })
    expect(outputLines('cut -c 1 about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('cut -c 1 about.txt', 'projects')).toBe('projects')
    expect(themeAfter('cut -c 1 about.txt', 'amber')).toBe('amber')
    expect(themeToStore('cut -c 1 resume.txt', 'mono')).toBeNull()

    const resumeText = outputLines('cat resume.txt')
    const blank = resumeText.findIndex((line) => line === '')
    expect(blank).toBeGreaterThan(0)
    expect(outputLines('cut -c 1- resume.txt')).toEqual(resumeText)
    expect(outputLines('cut -c 1- resume.txt')[blank]).toBe('')

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`cut -c 1,3 ${path}`)).toEqual(charactersOf(text, '1,3'))
      expect(outputLines(`cut -c 2- ${path}`)).toEqual(charactersOf(text, '2-'))
    }
  })

  it('selects fields with a delimiter and keeps lines that have none', () => {
    expect(cutFields('a:b:c', cutSpans('2'), ':', false)).toBe('b')
    expect(cutFields('a:b:c', cutSpans('1,3'), ':', false)).toBe('a:c')
    expect(cutFields('a:b:c', cutSpans('3,1'), ':', false)).toBe('a:c')
    expect(cutFields('a:b:c', cutSpans('2-'), ':', false)).toBe('b:c')
    expect(cutFields('a:b:c', cutSpans('-2'), ':', false)).toBe('a:b')
    expect(cutFields('a:b:c', cutSpans('1-3,2'), ':', false)).toBe('a:b:c')
    expect(cutFields('a::c', cutSpans('2'), ':', false)).toBe('')
    expect(cutFields('a:b', cutSpans('1,5'), ':', false)).toBe('a')
    expect(cutFields('a:b', cutSpans('5'), ':', false)).toBe('')
    expect(cutFields('a:b', cutSpans('2,2,1'), ':', false)).toBe('a:b')
    expect(cutFields('hello', cutSpans('2'), ':', false)).toBe('hello')
    expect(cutFields('hello', cutSpans('1'), ':', false)).toBe('hello')
    expect(cutFields('hello', cutSpans('2'), ':', true)).toBeNull()
    expect(cutFields('a:b', cutSpans('2'), ':', true)).toBe('b')
    expect(cutFields('a.b.c', cutSpans('2'), '.', false)).toBe('b')
    expect(cutFields('a*b', cutSpans('2'), '*', false)).toBe('b')
    expect(cutFields('a|b', cutSpans('1'), '|', false)).toBe('a')
    expect(cutFields('a\tb\tc', cutSpans('1,3'), '\t', false)).toBe('a\tc')
    expect(cutFields('a😀b😀c', cutSpans('2'), '😀', false)).toBe('b')
    expect(cutFields('', cutSpans('1'), '\t', false)).toBe('')
    expect(cutFields('', cutSpans('1'), '\t', true)).toBeNull()

    expect(outputLines('echo a:b:c | cut -d: -f 2')).toEqual(['b'])
    expect(outputLines('echo a:b:c | cut -d : -f 1,3')).toEqual(['a:c'])
    expect(outputLines('echo a:b:c | cut -d: -f3,1')).toEqual(['a:c'])
    expect(outputLines('echo a:b:c | cut -d: -f 2-')).toEqual(['b:c'])
    expect(outputLines('echo a:b:c | cut -d: -f -2')).toEqual(['a:b'])
    expect(outputLines('echo a:b:c | cut -d: -f1-3,2')).toEqual(['a:b:c'])
    expect(outputLines('echo a::b | cut -d: -f 2')).toEqual([''])
    expect(outputLines('echo a::b | cut -d: -s -f 2')).toEqual([''])
    expect(outputLines('echo a:b | cut -d: -f 5')).toEqual([''])
    expect(outputLines('echo : | cut -d: -f 1,2')).toEqual([':'])
    expect(outputLines('echo hello | cut -d: -f 2')).toEqual(['hello'])
    expect(outputLines('echo hello | cut -d: -s -f 2')).toEqual([])
    expect(outputLines('echo a:b:c | cut -sd: -f 2')).toEqual(['b'])
    expect(outputLines('echo hello | cut -sf1')).toEqual([])
    expect(outputLines('echo a,b:c | cut -d: -d, -f 1')).toEqual(['a'])
    expect(outputLines('echo a😀b | cut -d 😀 -f 2')).toEqual(['b'])
    expect(outputLines('echo hello | nl | cut -f 2')).toEqual(['hello'])
    expect(outputLines('echo hello | nl | cut -f 1')).toEqual(['     1'])
    expect(outputLines('echo hello | cut -f 2')).toEqual(['hello'])
    expect(outputLines('echo hello | cut -s -f 2')).toEqual([])

    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    expect(outputLines('cut -f 1 about.txt')).toEqual(aboutText)
    expect(outputLines('cut -s -f 1 about.txt')).toEqual([])
    expect(outputLines('cut -f 2 resume.txt')).toEqual(resumeText)
    expect(outputLines('cut -s -f 1 resume.txt')).toEqual([])
    expect(outputLines('cut -d, -f 1 about.txt')).toEqual(
      fieldsOf(aboutText, '1', ','),
    )
    expect(outputLines('cut -d , -f 2- about.txt')).toEqual(
      fieldsOf(aboutText, '2-', ','),
    )
    expect(outputLines('cut -s -d, -f 1 about.txt')).toEqual(
      fieldsOf(aboutText, '1', ',', true),
    )
    expect(fieldsOf(aboutText, '1', ',', true).length).toBeGreaterThan(0)
    expect(fieldsOf(aboutText, '1', ',', true).length).toBeLessThan(
      aboutText.length,
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`cut -d: -f 1 ${path}`)).toEqual(fieldsOf(text, '1', ':'))
      expect(outputLines(`cut -s -d: -f 2- ${path}`)).toEqual(
        fieldsOf(text, '2-', ':', true),
      )
    }
  })

  it('prints several files in order and keeps going after a bad path', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('cut -c 1 about.txt resume.txt')).toEqual([
      ...charactersOf(aboutText, '1'),
      ...charactersOf(resumeText, '1'),
    ])
    expect(outputLines('cut -c 1 resume.txt about.txt')).toEqual([
      ...charactersOf(resumeText, '1'),
      ...charactersOf(aboutText, '1'),
    ])
    expect(outputLines('cut -c 1 about.txt projects resume.txt')).toEqual([
      ...charactersOf(aboutText, '1'),
      'cut: projects: Is a directory',
      ...charactersOf(resumeText, '1'),
    ])
    expect(outputLines('cut -d, -f 1 nope about.txt')).toEqual([
      'cut: nope: No such file or directory',
      ...fieldsOf(aboutText, '1', ','),
    ])
    expect(outputLines('  cut   -c   1   about.txt   resume.txt  ')).toEqual(
      outputLines('cut -c 1 about.txt resume.txt'),
    )
    expect(outputLines('cut -c 1 -c 2-4 about.txt')).toEqual(
      outputLines('cut -c 2-4 about.txt'),
    )
  })

  it('resolves a path from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cut -c 1 ../about.txt', 'projects')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('cut -c 1 ~/about.txt')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('cut -c 1 /about.txt', 'projects')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('cut -c 1 projects/../about.txt')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('cut -d: -f 1 ~/resume.txt', 'projects')).toEqual(
      fieldsOf(outputLines('cat resume.txt'), '1', ':'),
    )
    expect(outputLines('cut -c 1 about.txt', 'projects')).toEqual([
      'cut: about.txt: No such file or directory',
    ])
    expect(cwdAfter('cut -c 1 ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('cut -c 1 nope', 'projects')).toBe('projects')
  })

  it('cuts piped input when no path is given', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cat about.txt | cut -c 1')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('cut -c 1-3 about.txt | cut -c 1')).toEqual(
      charactersOf(aboutText, '1'),
    )
    expect(outputLines('echo hello | cut -c 1')).toEqual(['h'])
    expect(outputLines('echo hello | cut -c 2,4')).toEqual(['el'])
    expect(outputLines('echo hello | cut -c 1-3')).toEqual(['hel'])
    expect(outputLines('echo hello world | cut -c 1-5')).toEqual(['hello'])
    expect(outputLines('echo abcd | cut -c 3,1 | rev')).toEqual(['ca'])
    expect(outputLines('echo a:b:c:d | cut -d: -f 2,4 | cut -d: -f 1')).toEqual([
      'b',
    ])
    expect(outputLines('echo | cut -c 1')).toEqual([''])
    expect(outputLines('echo café | cut -c 4')).toEqual(['é'])
    expect(outputLines('echo a😀b | cut -c 2')).toEqual(['😀'])
    expect(outputLines('ls | cut -c 1')).toEqual(
      charactersOf(outputLines('ls'), '1'),
    )
    expect(outputLines('grep nope about.txt | cut -c 1')).toEqual([])
    expect(outputLines('echo nope | cut -c 1 about.txt')).toEqual(
      outputLines('cut -c 1 about.txt'),
    )
    expect(outputLines('cut -c 1 about.txt projects | wc -l')).toEqual([
      ...charactersOf(aboutText, '1'),
      'cut: projects: Is a directory',
    ])
    expect(outputLines('cut -c 1 nope | wc -l')).toEqual([
      'cut: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | cut -x')).toEqual([
      "cut: invalid option -- 'x'",
    ])
    expect(outputLines('echo abcd | cut -c 1 -c 2-')).toEqual(['bcd'])
    expect(cwdAfter('cat about.txt | cut -c 1', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | cut -c 1', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | cut -c 1', 'amber')).toBeNull()
  })

  it('reports a missing list, a bad option, a bad path, and a directory', () => {
    expect(outputLines('cut')).toEqual([
      'cut: you must specify a list of characters or fields',
    ])
    expect(outputLines('cut about.txt')).toEqual([
      'cut: you must specify a list of characters or fields',
    ])
    expect(outputLines('cut --')).toEqual([
      'cut: you must specify a list of characters or fields',
    ])
    expect(outputLines('cut -c 1')).toEqual(['cut: missing operand'])
    expect(outputLines('cut -f 1')).toEqual(['cut: missing operand'])
    expect(outputLines('cut -c')).toEqual([
      "cut: option requires an argument -- 'c'",
    ])
    expect(outputLines('cut -f')).toEqual([
      "cut: option requires an argument -- 'f'",
    ])
    expect(outputLines('cut -d')).toEqual([
      "cut: option requires an argument -- 'd'",
    ])
    expect(outputLines('cut -c 1 -d')).toEqual([
      "cut: option requires an argument -- 'd'",
    ])
    expect(outputLines('cut -c 1 -f 2 about.txt')).toEqual([
      'cut: only one list may be specified',
    ])
    expect(outputLines('cut -f 1 -c 2 about.txt')).toEqual([
      'cut: only one list may be specified',
    ])
    expect(outputLines('cut -d: -c 1 about.txt')).toEqual([
      'cut: delimiter may only be used with fields',
    ])
    expect(outputLines('cut -c 1 -d : about.txt')).toEqual([
      'cut: delimiter may only be used with fields',
    ])
    expect(outputLines('cut -d:')).toEqual([
      'cut: delimiter may only be used with fields',
    ])
    expect(outputLines('cut -d ab -f 1 about.txt')).toEqual([
      'cut: delimiter must be a single character',
    ])
    expect(outputLines('cut -d:, -f1 about.txt')).toEqual([
      'cut: delimiter must be a single character',
    ])
    expect(outputLines('cut -s -c 1 about.txt')).toEqual([
      'cut: -s may only be used with fields',
    ])
    expect(outputLines('cut -sc1 about.txt')).toEqual([
      'cut: -s may only be used with fields',
    ])
    expect(outputLines('cut -s')).toEqual([
      'cut: -s may only be used with fields',
    ])
    expect(outputLines('cut -x about.txt')).toEqual([
      "cut: invalid option -- 'x'",
    ])
    expect(outputLines('cut -b 1 about.txt')).toEqual([
      "cut: invalid option -- 'b'",
    ])
    expect(outputLines('cut -c 1 about.txt -z')).toEqual([
      "cut: invalid option -- 'z'",
    ])
    expect(outputLines('cut -cs about.txt')).toEqual([
      "cut: invalid range: 's'",
    ])
    expect(outputLines('cut -c 0 about.txt')).toEqual(["cut: invalid range: '0'"])
    expect(outputLines('cut -c 4-2 about.txt')).toEqual([
      "cut: invalid range: '4-2'",
    ])
    expect(outputLines('cut -c a about.txt')).toEqual(["cut: invalid range: 'a'"])
    expect(outputLines('cut -c 1.5 about.txt')).toEqual([
      "cut: invalid range: '1.5'",
    ])
    expect(outputLines('cut -f 0 about.txt')).toEqual(["cut: invalid range: '0'"])
    expect(outputLines('cut -f -0 about.txt')).toEqual([
      "cut: invalid range: '-0'",
    ])
    expect(outputLines('cut -c 1, about.txt')).toEqual([
      "cut: invalid range: '1,'",
    ])
    expect(outputLines('cut -c --1 about.txt')).toEqual([
      "cut: invalid range: '--1'",
    ])
    expect(outputLines('cut -c 2-0 about.txt')).toEqual([
      "cut: invalid range: '2-0'",
    ])
    expect(outputLines('cut -c 1 nope')).toEqual([
      'cut: nope: No such file or directory',
    ])
    expect(outputLines('cut -c 1 -- -n')).toEqual([
      'cut: -n: No such file or directory',
    ])
    expect(outputLines('cut -c 1 -- about.txt')).toEqual(
      outputLines('cut -c 1 about.txt'),
    )
    expect(outputLines('cut -c 1 projects')).toEqual([
      'cut: projects: Is a directory',
    ])
    expect(outputLines('cut -c 1 projects/')).toEqual([
      'cut: projects/: Is a directory',
    ])
    expect(outputLines('cut -c 1 about.txt/')).toEqual([
      'cut: about.txt/: Not a directory',
    ])
    expect(outputLines('cut -c 1 about.txt/extra')).toEqual([
      'cut: about.txt/extra: Not a directory',
    ])
    expect(outputLines('CUT')).toEqual(['command not found: CUT'])
    expect(cwdAfter('cut -c 0 about.txt', 'projects')).toBe('projects')
    expect(themeAfter('cut -x', 'mono')).toBe('mono')
    expect(themeToStore('cut -c 1 about.txt', 'amber')).toBeNull()
    expect(outputLines('cut -c 1 nope').join('\n')).not.toContain('coming soon')
  })

  it('lists cut in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'cut')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Select characters or fields from each line')
    expect(outputLines('help')).toContain(
      `${'cut'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man cut')
    expect(page).toEqual(manCommand(['cut']))
    expect(page).toContain('    cut — Select characters or fields from each line')
    expect(page).toContain(
      '    cut {-c LIST | -f LIST} [-d DELIM] [-s] [file...]',
    )
    expect(page.join('\n')).toContain('left to right')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('tr', () => {
  function translated(
    lines: readonly string[],
    from: string,
    to: string,
  ): string[] {
    const source = parseTrSet(from)
    const target = parseTrSet(to)
    if (!source.ok || !target.ok) {
      throw new Error('expected valid sets')
    }
    return lines.map((line) => translateChars(line, source.chars, target.chars))
  }

  function deleted(lines: readonly string[], set: string): string[] {
    const parsed = parseTrSet(set)
    if (!parsed.ok) {
      throw new Error('expected a valid set')
    }
    return lines.map((line) => deleteChars(line, parsed.chars))
  }

  function squeezed(lines: readonly string[], set: string): string[] {
    const parsed = parseTrSet(set)
    if (!parsed.ok) {
      throw new Error('expected a valid set')
    }
    return lines.map((line) => squeezeChars(line, parsed.chars))
  }

  it('expands literals and ascending ranges and rejects a reversed range', () => {
    expect(parseTrSet('abc')).toEqual({ ok: true, chars: ['a', 'b', 'c'] })
    expect(parseTrSet('a-c')).toEqual({ ok: true, chars: ['a', 'b', 'c'] })
    expect(parseTrSet('A-C')).toEqual({ ok: true, chars: ['A', 'B', 'C'] })
    expect(parseTrSet('0-2')).toEqual({ ok: true, chars: ['0', '1', '2'] })
    expect(parseTrSet('a-a')).toEqual({ ok: true, chars: ['a'] })
    expect(parseTrSet('-az')).toEqual({ ok: true, chars: ['-', 'a', 'z'] })
    expect(parseTrSet('az-')).toEqual({ ok: true, chars: ['a', 'z', '-'] })
    expect(parseTrSet('a-cX')).toEqual({
      ok: true,
      chars: ['a', 'b', 'c', 'X'],
    })
    expect(parseTrSet('')).toEqual({ ok: true, chars: [] })
    expect(parseTrSet('z-a')).toEqual({ ok: false, range: 'z-a' })
    expect(parseTrSet('Z-A')).toEqual({ ok: false, range: 'Z-A' })
    expect(parseTrSet('9-0')).toEqual({ ok: false, range: '9-0' })
    expect(parseTrSet('a-c-e')).toEqual({
      ok: true,
      chars: ['a', 'b', 'c', '-', 'e'],
    })
  })

  it('translates, deletes, and squeezes characters on each line', () => {
    expect(translateChars('hello', ['a', 'b', 'c'], ['x', 'y', 'z'])).toBe(
      'hello',
    )
    expect(translateChars('abc', ['a', 'b', 'c'], ['x', 'y', 'z'])).toBe('xyz')
    expect(translateChars('abc', ['a', 'b', 'c'], ['x'])).toBe('xxx')
    expect(translateChars('abc', ['a', 'b', 'c'], ['x', 'y'])).toBe('xyy')
    expect(translateChars('Hello', parseSet('a-z'), parseSet('A-Z'))).toBe(
      'HELLO',
    )
    expect(translateChars('café', ['é'], ['e'])).toBe('cafe')
    expect(translateChars('a😀b', ['😀'], ['*'])).toBe('a*b')
    expect(translateChars('', ['a'], ['b'])).toBe('')
    expect(deleteChars('hello', ['l'])).toBe('heo')
    expect(deleteChars('hello', parseSet('a-z'))).toBe('')
    expect(deleteChars('a-b-c', ['-'])).toBe('abc')
    expect(deleteChars('café', ['é'])).toBe('caf')
    expect(squeezeChars('hello', ['l'])).toBe('helo')
    expect(squeezeChars('aaabaaa', ['a'])).toBe('aba')
    expect(squeezeChars('aaabaaa', ['b'])).toBe('aaabaaa')
    expect(squeezeChars('  a  b', [' '])).toBe(' a b')
    expect(squeezeChars('😀😀a', ['😀'])).toBe('😀a')

    expect(outputLines('echo hello | tr a-z A-Z')).toEqual(['HELLO'])
    expect(outputLines('echo hello | tr a-z A')).toEqual(['AAAAA'])
    expect(outputLines('echo hello | tr el ip')).toEqual(['hippo'])
    expect(outputLines('echo hello | tr abc x')).toEqual(['hello'])
    expect(outputLines('echo Hello | tr a-z A-Z')).toEqual(['HELLO'])
    expect(outputLines('echo hello | tr -d l')).toEqual(['heo'])
    expect(outputLines('echo hello | tr -d a-z')).toEqual([''])
    expect(outputLines('echo a-b | tr -d -')).toEqual(['ab'])
    expect(outputLines('echo hello | tr -s l')).toEqual(['helo'])
    expect(outputLines('echo aaabaaa | tr -s a')).toEqual(['aba'])
    expect(outputLines('echo hello world | tr -s a-z')).toEqual(['helo world'])
    expect(outputLines('echo | tr a-z A-Z')).toEqual([''])
    expect(outputLines('echo café | tr é e')).toEqual(['cafe'])
    expect(outputLines('echo a😀b | tr 😀 *')).toEqual(['a*b'])
    expect(outputLines('  echo   hello   |   tr   a-z   A-Z  ')).toEqual([
      'HELLO',
    ])
    expect(runLine('  echo hello | tr a-z A-Z  ')[0]).toEqual({
      kind: 'echo',
      line: '  echo hello | tr a-z A-Z  ',
      cwd: '',
    })
    expect(outputLines('echo hello | tr a-z A-Z').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('echo hello | tr a-z A-Z', 'projects')).toBe('projects')
    expect(themeAfter('echo hello | tr a-z A-Z', 'amber')).toBe('amber')
    expect(themeToStore('echo hello | tr a-z A-Z', 'mono')).toBeNull()
  })

  it('keeps piped line structure and reads files only through a pipe', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    const blank = resumeText.findIndex((line) => line === '')
    expect(blank).toBeGreaterThan(0)

    expect(outputLines('cat about.txt | tr a-z A-Z')).toEqual(
      translated(aboutText, 'a-z', 'A-Z'),
    )
    expect(outputLines('cat about.txt | tr a-z A-Z')[0]).toBe(
      about.name.toUpperCase(),
    )
    expect(outputLines('cat resume.txt | tr a-z A-Z')).toEqual(
      translated(resumeText, 'a-z', 'A-Z'),
    )
    expect(outputLines('cat resume.txt | tr a-z A-Z')[blank]).toBe('')
    expect(outputLines('cat about.txt | tr -d aeiou')).toEqual(
      deleted(aboutText, 'aeiou'),
    )
    expect(outputLines('cat about.txt | tr -s a-z')).toEqual(
      squeezed(aboutText, 'a-z'),
    )
    expect(outputLines('ls | tr a-z A-Z')).toEqual(
      translated(outputLines('ls'), 'a-z', 'A-Z'),
    )
    expect(outputLines('grep nope about.txt | tr a-z A-Z')).toEqual([])
    expect(outputLines('echo hello | tr a-z A-Z | tr A-Z a-z')).toEqual([
      'hello',
    ])
    expect(outputLines('echo hello | tr -d l | rev')).toEqual(['oeh'])
    expect(outputLines('cat about.txt | tr a-z A-Z | wc -l')).toEqual([
      String(aboutText.length),
    ])
    expect(cwdAfter('cat about.txt | tr a-z A-Z', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | tr a-z A-Z', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | tr a-z A-Z', 'amber')).toBeNull()
  })

  it('reports a missing set, extra operand, unknown flag, reversed range, and no pipe', () => {
    expect(outputLines('tr')).toEqual(['tr: missing operand'])
    expect(outputLines('tr --')).toEqual(['tr: missing operand'])
    expect(outputLines('tr a-z')).toEqual(['tr: missing operand'])
    expect(outputLines('tr -d')).toEqual(['tr: missing operand'])
    expect(outputLines('tr -s')).toEqual(['tr: missing operand'])
    expect(outputLines('echo hello | tr')).toEqual(['tr: missing operand'])
    expect(outputLines('echo hello | tr a-z')).toEqual(['tr: missing operand'])
    expect(outputLines('echo hello | tr -d')).toEqual(['tr: missing operand'])
    expect(outputLines('echo hello | tr -s')).toEqual(['tr: missing operand'])
    expect(outputLines('tr a-z A-Z')).toEqual(['tr: missing input'])
    expect(outputLines('tr -d a-z')).toEqual(['tr: missing input'])
    expect(outputLines('tr -s a-z')).toEqual(['tr: missing input'])
    expect(outputLines('tr a-z A-Z about.txt')).toEqual([
      "tr: extra operand 'about.txt'",
    ])
    expect(outputLines('echo hello | tr a-z A-Z about.txt')).toEqual([
      "tr: extra operand 'about.txt'",
    ])
    expect(outputLines('echo hello | tr -d a-z A-Z')).toEqual([
      "tr: extra operand 'A-Z'",
    ])
    expect(outputLines('echo hello | tr -s a-z extra')).toEqual([
      "tr: extra operand 'extra'",
    ])
    expect(outputLines('echo hello | tr -x a-z A-Z')).toEqual([
      "tr: invalid option -- 'x'",
    ])
    expect(outputLines('echo hello | tr -c a-z A-Z')).toEqual([
      "tr: invalid option -- 'c'",
    ])
    expect(outputLines('echo hello | tr -ds a-z')).toEqual([
      'tr: cannot combine -d and -s',
    ])
    expect(outputLines('echo hello | tr z-a A-Z')).toEqual([
      "tr: invalid range: 'z-a'",
    ])
    expect(outputLines('echo hello | tr a-z Z-A')).toEqual([
      "tr: invalid range: 'Z-A'",
    ])
    expect(outputLines('echo hello | tr -d 9-0')).toEqual([
      "tr: invalid range: '9-0'",
    ])
    expect(outputLines('echo hello | tr -- -d x')).toEqual(['hello'])
    expect(outputLines('echo -d | tr -- -d x')).toEqual(['xx'])
    expect(outputLines('TR')).toEqual(['command not found: TR'])
    expect(outputLines('tr a-z A-Z | wc -l')).toEqual(['tr: missing input'])
    expect(outputLines('echo hello | tr -x a-z A-Z | wc -l')).toEqual([
      "tr: invalid option -- 'x'",
    ])
    expect(outputLines('cat missing | tr a-z A-Z')).toEqual([
      'cat: missing: No such file or directory',
    ])
    expect(cwdAfter('tr a-z A-Z', 'projects')).toBe('projects')
    expect(themeAfter('tr -x', 'mono')).toBe('mono')
    expect(themeToStore('echo hello | tr a-z A-Z', 'amber')).toBeNull()
    expect(outputLines('tr a-z A-Z').join('\n')).not.toContain('coming soon')
  })

  it('lists tr in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'tr')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Translate or delete characters')
    expect(outputLines('help')).toContain(
      `${'tr'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man tr')
    expect(page).toEqual(manCommand(['tr']))
    expect(page).toContain('    tr — Translate or delete characters')
    expect(page).toContain('    tr [-d|-s] SET1 [SET2]')
    expect(page.join('\n')).toContain('repeats its last character')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

function parseSet(set: string): string[] {
  const parsed = parseTrSet(set)
  if (!parsed.ok) {
    throw new Error('expected a valid set')
  }
  return parsed.chars
}

function textsDuring(
  format: string,
  utc: boolean,
  start: number,
  end: number,
): string[] {
  const values = new Set<string>()
  const from = Math.floor(start / 1000) * 1000
  const to = Math.floor(end / 1000) * 1000
  for (let time = from; time <= to; time += 1000) {
    const formatted = formatDate(new Date(time), format, utc)
    if (formatted.ok) {
      values.add(formatted.text)
    }
  }
  return [...values]
}

describe('cal', () => {
  it('prints the current local month and a chosen month', () => {
    const start = new Date()
    const local = outputLines('cal')
    const spaced = outputLines('  cal   2   2024  ')
    const end = new Date()

    expect(runLine('cal')[0]).toEqual({ kind: 'echo', line: 'cal', cwd: '' })
    expect(runLine('  cal   2   2024  ')[0]).toEqual({
      kind: 'echo',
      line: '  cal   2   2024  ',
      cwd: '',
    })
    const months = [start, end].map((now) =>
      calendarLines(now.getFullYear(), now.getMonth() + 1),
    )
    expect(months).toContainEqual(local)
    expect(spaced).toEqual(calendarLines(2024, 2))
    expect(outputLines('cal 12 9999')[0]).toBe('   December 9999')
    expect(outputLines('cal 2 1900')).toEqual(calendarLines(1900, 2))
    expect(outputLines('cal 2 2000')).toEqual(calendarLines(2000, 2))
    expect(outputLines('CAL')).toEqual(['command not found: CAL'])
    expect(outputLines('cal').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('cal', 'projects')).toBe('projects')
    expect(cwdAfter('cal 2 2024', 'projects')).toBe('projects')
    expect(themeAfter('cal', 'amber')).toBe('amber')
    expect(themeAfter('cal 2 2024', 'mono')).toBe('mono')
    expect(themeToStore('cal', 'green')).toBeNull()
    expect(themeToStore('cal 2 2024', 'amber')).toBeNull()
  })

  it('feeds calendar lines to the next stage and stops the pipeline on an error', () => {
    const start = new Date()
    const head = outputLines('cal | head -n 3')
    const echoed = outputLines('echo hi | cal 2 2024')
    const end = new Date()
    const february = calendarLines(2024, 2)
    const heads = [start, end].map((now) =>
      calendarLines(now.getFullYear(), now.getMonth() + 1).slice(0, 3),
    )

    expect(heads).toContainEqual(head)
    expect(echoed).toEqual(february)
    expect(echoed).not.toContain('hi')
    expect(outputLines('cal 2 2024 | head -n 3')).toEqual(february.slice(0, 3))
    expect(outputLines('cal 2 2024 | wc -l')).toEqual([String(february.length)])
    expect(outputLines('echo hi | cal 2 2024 | wc -l')).toEqual([
      String(february.length),
    ])
    expect(outputLines('cal about.txt')).toEqual([
      'cal: usage: cal [month year]',
    ])
    expect(outputLines('cal 2')).toEqual(['cal: usage: cal [month year]'])
    expect(outputLines('cal 2 | head -n 3')).toEqual([
      'cal: usage: cal [month year]',
    ])
    expect(outputLines('cal 2 2024 extra')).toEqual(['cal: too many arguments'])
    expect(outputLines('cal 2 2024 extra | wc -l')).toEqual([
      'cal: too many arguments',
    ])
    expect(outputLines('cal 13 2024')).toEqual(["cal: invalid month: '13'"])
    expect(outputLines('cal 2 0')).toEqual(["cal: invalid year: '0'"])
    expect(outputLines('cal foo 2024')).toEqual(["cal: invalid month: 'foo'"])
    expect(outputLines('echo hi | cal -x | wc -l')).toEqual([
      "cal: invalid option -- 'x'",
    ])
    expect(outputLines('cal 2 2024 | rev')[0]).toBe(
      [...(february[0] ?? '')].reverse().join(''),
    )
    expect(cwdAfter('echo hi | cal 2 2024', 'projects')).toBe('projects')
    expect(cwdAfter('cal 2', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | cal 2 2024', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | cal 2 2024', 'amber')).toBeNull()
    expect(outputLines('cal 2').join('\n')).not.toContain('coming soon')
  })

  it('lists cal in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'cal')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print a monthly calendar')
    expect(outputLines('help')).toContain(
      `${'cal'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man cal')
    expect(page).toEqual(manCommand(['cal']))
    expect(page).toContain('    cal — Print a monthly calendar')
    expect(page).toContain('    cal [month year]')
    expect(page.join('\n')).toContain('current local month')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('date', () => {
  it('prints the current local time and UTC with -u', () => {
    const start = Date.now()
    const local = outputLines('date')
    const utc = outputLines('date -u')
    const spaced = outputLines('  date   -u   +%Y-%m-%d %H:%M:%S  ')
    const end = Date.now()

    expect(runLine('date')[0]).toEqual({ kind: 'echo', line: 'date', cwd: '' })
    expect(runLine('  date   -u   +%Y-%m-%d %H:%M:%S  ')[0]).toEqual({
      kind: 'echo',
      line: '  date   -u   +%Y-%m-%d %H:%M:%S  ',
      cwd: '',
    })
    expect(local).toHaveLength(1)
    expect(utc).toHaveLength(1)
    expect(spaced).toHaveLength(1)
    expect(textsDuring(defaultDateFormat, false, start, end)).toContain(local[0])
    expect(textsDuring(defaultDateFormat, true, start, end)).toContain(utc[0])
    expect(utc[0]).toMatch(/^([A-Z][a-z]{2} ){2} ?\d{1,2} \d{2}:\d{2}:\d{2} UTC \d{4}$/)
    expect(textsDuring('%Y-%m-%d %H:%M:%S', true, start, end)).toContain(spaced[0])
    expect(outputLines('date +')).toEqual([''])
    expect(outputLines('date -- +%Y').join('')).toMatch(/^\d{4}$/)
    expect(outputLines('DATE')).toEqual(['command not found: DATE'])
    expect(outputLines('date').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('date', 'projects')).toBe('projects')
    expect(cwdAfter('date -u +%Y', 'projects')).toBe('projects')
    expect(themeAfter('date', 'amber')).toBe('amber')
    expect(themeAfter('date -u', 'mono')).toBe('mono')
    expect(themeToStore('date', 'green')).toBeNull()
    expect(themeToStore('date -u +%Y', 'amber')).toBeNull()
  })

  it('ignores a file and piped input, and stops the pipeline on an error', () => {
    const start = Date.now()
    const year = outputLines('echo hi | date -u +%Y')
    const reversed = outputLines('date -u +%Y | rev')
    const end = Date.now()
    const years = textsDuring('%Y', true, start, end)

    expect(years).toContain(year[0])
    expect(year).not.toContain('hi')
    expect(years.map((value) => [...value].reverse().join(''))).toContain(
      reversed[0],
    )
    expect(outputLines('echo hi | date -u +%Y | wc -l')).toEqual(['1'])
    expect(outputLines('date about.txt')).toEqual([
      "date: extra operand 'about.txt'",
    ])
    expect(outputLines('date hello | wc -l')).toEqual([
      "date: extra operand 'hello'",
    ])
    expect(outputLines('echo hi | date -x | wc -l')).toEqual([
      "date: invalid option -- 'x'",
    ])
    expect(outputLines('date +%q')).toEqual(["date: invalid conversion '%q'"])
    expect(outputLines('date +%Y%')).toEqual(["date: invalid conversion '%'"])
    expect(cwdAfter('echo hi | date -u +%Y', 'projects')).toBe('projects')
    expect(cwdAfter('date hello', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | date -u', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | date -u', 'amber')).toBeNull()
    expect(outputLines('date hello').join('\n')).not.toContain('coming soon')
  })

  it('lists date in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'date')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print the current date and time')
    expect(outputLines('help')).toContain(
      `${'date'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man date')
    expect(page).toEqual(manCommand(['date']))
    expect(page).toContain('    date — Print the current date and time')
    expect(page).toContain('    date [-u] [+format]')
    expect(page.join('\n')).toContain('local date and time')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('uptime', () => {
  it('prints the session uptime, pretty duration, and start time', () => {
    const start = Date.now()
    const line = outputLines('uptime')[0] ?? ''
    const pretty = outputLines('uptime -p')[0] ?? ''
    const since = outputLines('uptime -s')
    const end = Date.now()

    expect(runLine('uptime')[0]).toEqual({
      kind: 'echo',
      line: 'uptime',
      cwd: '',
    })
    expect(line).toMatch(
      /^\d{2}:\d{2}:\d{2} up .+, 1 user, load average: 0\.00, 0\.00, 0\.00$/,
    )
    expect(pretty).toMatch(/^up /)
    expect(since).toEqual(uptimeLines(['-s'], new Date(end), sessionStartedAt).lines)
    expect(since[0]).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    expect(outputLines('  uptime  ')).toHaveLength(1)
    expect(outputLines('uptime --')).toHaveLength(1)
    expect(outputLines('UPTIME')).toEqual(['command not found: UPTIME'])
    expect(outputLines('uptime').join('\n')).not.toContain('coming soon')
    expect(start).toBeLessThanOrEqual(end)
    expect(cwdAfter('uptime', 'projects')).toBe('projects')
    expect(themeAfter('uptime -p', 'amber')).toBe('amber')
    expect(themeToStore('uptime', 'green')).toBeNull()
  })

  it('feeds uptime lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('uptime -s | tac')).toEqual(outputLines('uptime -s'))
    expect(outputLines('echo hi | uptime -s')).toEqual(outputLines('uptime -s'))
    expect(outputLines('echo hi | uptime -s')).not.toContain('hi')
    expect(outputLines('uptime -s | wc -l')).toEqual(['1'])
    expect(outputLines('echo hi | uptime extra | wc -l')).toEqual([
      "uptime: extra operand 'extra'",
    ])
    expect(outputLines('uptime -x | wc -l')).toEqual([
      "uptime: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | uptime', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | uptime', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | uptime', 'amber')).toBeNull()
  })

  it('prints a shell error for an extra operand or a bad flag', () => {
    expect(outputLines('uptime extra')).toEqual([
      "uptime: extra operand 'extra'",
    ])
    expect(outputLines('uptime -ps')).toEqual(['uptime: cannot use -p with -s'])
    expect(outputLines('uptime -x')).toEqual(["uptime: invalid option -- 'x'"])
    expect(cwdAfter('uptime -x', 'projects')).toBe('projects')
    expect(themeAfter('uptime -x', 'mono')).toBe('mono')
    expect(themeToStore('uptime', 'amber')).toBeNull()
    expect(outputLines('uptime extra').join('\n')).not.toContain('coming soon')
  })

  it('lists uptime in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'uptime')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe(
      'Print how long the session has been running',
    )
    expect(outputLines('help')).toContain(
      `${'uptime'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man uptime')
    expect(page).toEqual(manCommand(['uptime']))
    expect(page).toContain(
      '    uptime — Print how long the session has been running',
    )
    expect(page).toContain('    uptime [-ps]')
    expect(page.join('\n')).toContain('pretty duration')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('seq', () => {
  it('prints integer sequences, including a negative step', () => {
    expect(runLine('seq 5')[0]).toEqual({
      kind: 'echo',
      line: 'seq 5',
      cwd: '',
    })
    expect(outputLines('seq 5')).toEqual(['1', '2', '3', '4', '5'])
    expect(outputLines('  seq   2   5  ')).toEqual(['2', '3', '4', '5'])
    expect(outputLines('seq 1 2 9')).toEqual(['1', '3', '5', '7', '9'])
    expect(outputLines('seq 5 -1 1')).toEqual(['5', '4', '3', '2', '1'])
    expect(outputLines('seq -w 1 10')).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
      '07',
      '08',
      '09',
      '10',
    ])
    expect(outputLines('seq -s , 1 5')).toEqual(['1,2,3,4,5'])
    expect(outputLines('seq 5 1')).toEqual([])
    expect(outputLines('seq 1 -1 5')).toEqual([])
    expect(outputLines('SEQ 5')).toEqual(['command not found: SEQ'])
    expect(outputLines('seq 5').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('seq 5', 'projects')).toBe('projects')
    expect(themeAfter('seq 5', 'amber')).toBe('amber')
    expect(themeToStore('seq 5', 'green')).toBeNull()
  })

  it('feeds sequence lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('seq 1 5 | tac')).toEqual(['5', '4', '3', '2', '1'])
    expect(outputLines('echo hi | seq 3')).toEqual(['1', '2', '3'])
    expect(outputLines('echo hi | seq 3')).not.toContain('hi')
    expect(outputLines('seq 1 5 | wc -l')).toEqual(['5'])
    expect(outputLines('seq -s , 1 5 | wc -l')).toEqual(['1'])
    expect(outputLines('seq -w 1 10 | tail -n 1')).toEqual(['10'])
    expect(outputLines('seq about.txt')).toEqual([
      "seq: invalid integer: 'about.txt'",
    ])
    expect(outputLines('seq')).toEqual(['seq: missing operand'])
    expect(outputLines('seq | wc -l')).toEqual(['seq: missing operand'])
    expect(outputLines('seq 1 0 5 | wc -l')).toEqual([
      "seq: increment must not be 0: '0'",
    ])
    expect(outputLines('echo hi | seq -x 5 | wc -l')).toEqual([
      "seq: invalid option -- 'x'",
    ])
    expect(outputLines('seq -s')).toEqual([
      "seq: option requires an argument -- 's'",
    ])
    expect(outputLines('seq 1 1001')).toEqual([
      'seq: output exceeds 1000 numbers',
    ])
    expect(outputLines('seq 1 1001 | wc -l')).toEqual([
      'seq: output exceeds 1000 numbers',
    ])
    expect(cwdAfter('echo hi | seq 3', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | seq 3', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | seq 3', 'amber')).toBeNull()
    expect(outputLines('seq').join('\n')).not.toContain('coming soon')
  })

  it('lists seq in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'seq')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print a sequence of numbers')
    expect(outputLines('help')).toContain(
      `${'seq'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man seq')
    expect(page).toEqual(manCommand(['seq']))
    expect(page).toContain('    seq — Print a sequence of numbers')
    expect(page).toContain('    seq [-w] [-s SEP] [FIRST [INCREMENT]] LAST')
    expect(page.join('\n')).toContain('default to 1')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

function folded(
  lines: readonly string[],
  width: number,
  spaces = false,
): string[] {
  return lines.flatMap((line) => foldLine(line, width, spaces))
}

describe('fold', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('wraps short, exact, long, and empty lines at the default width and -w', () => {
    expect(DEFAULT_FOLD_WIDTH).toBe(80)
    expect(foldLine('', 80)).toEqual([''])
    expect(foldLine('short', 80)).toEqual(['short'])
    expect(foldLine('abcdefghij', 10)).toEqual(['abcdefghij'])
    expect(foldLine('abcdefghijk', 10)).toEqual(['abcdefghij', 'k'])
    expect(foldLine('abcdefghij', 5)).toEqual(['abcde', 'fghij'])
    expect(foldLine('hello world foo', 10)).toEqual(['hello worl', 'd foo'])
    expect(foldLine('ab', 1)).toEqual(['a', 'b'])
    expect(foldLine('caféxy', 4)).toEqual(['café', 'xy'])
    expect(foldLine('a😀bc', 3)).toEqual(['a😀b', 'c'])
    expect(foldLine('hello\tworld', 10)).toEqual(['hello\two', 'rld'])
    expect(foldLine('a\tb', 8)).toEqual(['a\t', 'b'])
    expect(foldLine('a\tb', 9)).toEqual(['a\tb'])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('fold about.txt')).toEqual(
      folded(aboutText, DEFAULT_FOLD_WIDTH),
    )
    expect(outputLines('fold about.txt')[0]).toBe(about.name)
    expect(outputLines('fold about.txt')).toContain(
      'Toronto-based Computer Science student at Toronto Metropolitan University (TMU),',
    )
    expect(outputLines('fold   about.txt')).toEqual(outputLines('fold about.txt'))
    expect(runLine('  fold   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  fold   about.txt  ',
      cwd: '',
    })
    expect(outputLines('fold about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('fold about.txt', 'projects')).toBe('projects')
    expect(themeAfter('fold about.txt', 'amber')).toBe('amber')
    expect(themeToStore('fold resume.txt', 'mono')).toBeNull()

    const resumeText = outputLines('cat resume.txt')
    const blank = resumeText.findIndex((line) => line === '')
    expect(blank).toBeGreaterThan(0)
    expect(outputLines('fold resume.txt')).toEqual(resumeText)
    expect(outputLines('fold resume.txt')[blank]).toBe('')
    expect(outputLines('fold -w 20 resume.txt')).toEqual(folded(resumeText, 20))
    expect(outputLines('fold -w20 resume.txt')).toEqual(
      outputLines('fold -w 20 resume.txt'),
    )
    expect(outputLines('fold -w 08 about.txt')).toEqual(
      folded(aboutText, 8),
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`fold ${path}`)).toEqual(
        folded(text, DEFAULT_FOLD_WIDTH),
      )
      expect(outputLines(`fold -w 40 ${path}`)).toEqual(folded(text, 40))
      expect(
        outputLines(`fold -w 40 ${path}`).every((line) => line.length <= 40),
      ).toBe(true)
    }
  })

  it('breaks at blanks with -s and falls back to a hard wrap', () => {
    expect(foldLine('hello world foo', 10, true)).toEqual([
      'hello ',
      'world foo',
    ])
    expect(foldLine('hello world', 5, true)).toEqual(['hello', ' ', 'world'])
    expect(foldLine('hello world', 6, true)).toEqual(['hello ', 'world'])
    expect(foldLine('abcdefghijk', 10, true)).toEqual(['abcdefghij', 'k'])
    expect(foldLine('hello     world', 10, true)).toEqual([
      'hello     ',
      'world',
    ])
    expect(foldLine('one two three four', 10, true)).toEqual([
      'one two ',
      'three four',
    ])
    expect(foldLine('hello ', 5, true)).toEqual(['hello', ' '])
    expect(foldLine('  ab', 3, true)).toEqual(['  ', 'ab'])
    expect(foldLine('', 10, true)).toEqual([''])
    expect(foldLine('short', 80, true)).toEqual(['short'])
    expect(foldLine('hello\tworld foo', 10, true)).toEqual([
      'hello\t',
      'world foo',
    ])
    expect(foldLine('a\tb c', 9, true)).toEqual(['a\t', 'b c'])

    expect(outputLines('echo hello world foo | fold -w 10 -s')).toEqual([
      'hello ',
      'world foo',
    ])
    expect(outputLines('echo hello world foo | fold -w10 -s')).toEqual([
      'hello ',
      'world foo',
    ])
    expect(outputLines('echo hello world foo | fold -sw 10')).toEqual([
      'hello ',
      'world foo',
    ])
    expect(outputLines('echo hello world foo | fold -sw10')).toEqual([
      'hello ',
      'world foo',
    ])
    expect(outputLines('echo hello world foo | fold -s -w 10')).toEqual([
      'hello ',
      'world foo',
    ])
    expect(outputLines('echo abcdefghijk | fold -w 10 -s')).toEqual([
      'abcdefghij',
      'k',
    ])
    expect(outputLines('echo hello world | fold -w 5 -s')).toEqual([
      'hello',
      ' ',
      'world',
    ])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('fold -s about.txt')).toEqual(
      folded(aboutText, DEFAULT_FOLD_WIDTH, true),
    )
    expect(outputLines('fold -s -w 40 about.txt')).toEqual(
      folded(aboutText, 40, true),
    )
    expect(outputLines('fold -s about.txt')).toContain(
      'Toronto-based Computer Science student at Toronto Metropolitan University ',
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`fold -s -w 24 ${path}`)).toEqual(
        folded(text, 24, true),
      )
    }
  })

  it('prints several files in order and keeps going after a bad path', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('fold -w 40 about.txt resume.txt')).toEqual([
      ...folded(aboutText, 40),
      ...folded(resumeText, 40),
    ])
    expect(outputLines('fold -w 40 resume.txt about.txt')).toEqual([
      ...folded(resumeText, 40),
      ...folded(aboutText, 40),
    ])
    expect(outputLines('fold -w 40 about.txt projects resume.txt')).toEqual([
      ...folded(aboutText, 40),
      'fold: projects: Is a directory',
      ...folded(resumeText, 40),
    ])
    expect(outputLines('fold -w 40 nope about.txt')).toEqual([
      'fold: nope: No such file or directory',
      ...folded(aboutText, 40),
    ])
    expect(outputLines('  fold   -w   40   about.txt   resume.txt  ')).toEqual(
      outputLines('fold -w 40 about.txt resume.txt'),
    )
    expect(outputLines('fold about.txt -w 40')).toEqual(
      outputLines('fold -w 40 about.txt'),
    )
  })

  it('resolves a path from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('fold -w 40 ../about.txt', 'projects')).toEqual(
      folded(aboutText, 40),
    )
    expect(outputLines('fold -w 40 ~/about.txt')).toEqual(folded(aboutText, 40))
    expect(outputLines('fold -w 40 /about.txt', 'projects')).toEqual(
      folded(aboutText, 40),
    )
    expect(outputLines('fold -w 40 projects/../about.txt')).toEqual(
      folded(aboutText, 40),
    )
    expect(outputLines('fold ~/resume.txt', 'projects')).toEqual(
      outputLines('fold resume.txt'),
    )
    expect(outputLines('fold about.txt', 'projects')).toEqual([
      'fold: about.txt: No such file or directory',
    ])
    expect(cwdAfter('fold ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('fold nope', 'projects')).toBe('projects')
  })

  it('folds piped input when no path is given', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cat about.txt | fold')).toEqual(
      folded(aboutText, DEFAULT_FOLD_WIDTH),
    )
    expect(outputLines('cat about.txt | fold -w 40')).toEqual(
      folded(aboutText, 40),
    )
    expect(outputLines('echo hello world foo | fold -w 10')).toEqual([
      'hello worl',
      'd foo',
    ])
    expect(outputLines('echo hello | fold')).toEqual(['hello'])
    expect(outputLines('echo hello world | fold -w 5')).toEqual([
      'hello',
      ' worl',
      'd',
    ])
    expect(outputLines('echo | fold')).toEqual([''])
    expect(outputLines('echo caféxy | fold -w 4')).toEqual(['café', 'xy'])
    expect(outputLines('echo a😀bc | fold -w 3')).toEqual(['a😀b', 'c'])
    expect(outputLines('ls | fold -w 4')).toEqual(
      folded(outputLines('ls'), 4),
    )
    expect(outputLines('grep nope about.txt | fold')).toEqual([])
    expect(outputLines('echo nope | fold about.txt')).toEqual(
      outputLines('fold about.txt'),
    )
    expect(outputLines('fold -w 40 about.txt projects | wc -l')).toEqual([
      ...folded(aboutText, 40),
      'fold: projects: Is a directory',
    ])
    expect(outputLines('fold nope | wc -l')).toEqual([
      'fold: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | fold -x')).toEqual([
      "fold: invalid option -- 'x'",
    ])
    expect(outputLines('seq 1 3 | fold')).toEqual(['1', '2', '3'])
    expect(outputLines('echo hello world | fold -w 5 | tac')).toEqual([
      'd',
      ' worl',
      'hello',
    ])
    expect(cwdAfter('cat about.txt | fold', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | fold', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | fold', 'amber')).toBeNull()
  })

  it('reports a missing operand, a bad width, a bad option, a missing path, and a directory', () => {
    expect(outputLines('fold')).toEqual(['fold: missing operand'])
    expect(outputLines('fold --')).toEqual(['fold: missing operand'])
    expect(outputLines('fold -s')).toEqual(['fold: missing operand'])
    expect(outputLines('fold -w 10')).toEqual(['fold: missing operand'])
    expect(outputLines('fold -w')).toEqual([
      "fold: option requires an argument -- 'w'",
    ])
    expect(outputLines('fold -sw')).toEqual([
      "fold: option requires an argument -- 'w'",
    ])
    expect(outputLines('fold -w 0 about.txt')).toEqual([
      "fold: invalid number of columns: '0'",
    ])
    expect(outputLines('fold -w0 about.txt')).toEqual([
      "fold: invalid number of columns: '0'",
    ])
    expect(outputLines('fold -w -1 about.txt')).toEqual([
      "fold: invalid number of columns: '-1'",
    ])
    expect(outputLines('fold -w foo about.txt')).toEqual([
      "fold: invalid number of columns: 'foo'",
    ])
    expect(outputLines('fold -w 1.5 about.txt')).toEqual([
      "fold: invalid number of columns: '1.5'",
    ])
    expect(outputLines('fold -w +2 about.txt')).toEqual([
      "fold: invalid number of columns: '+2'",
    ])
    expect(outputLines('fold -ws 10 about.txt')).toEqual([
      "fold: invalid number of columns: 's'",
    ])
    expect(outputLines('fold -x about.txt')).toEqual([
      "fold: invalid option -- 'x'",
    ])
    expect(outputLines('fold -b about.txt')).toEqual([
      "fold: invalid option -- 'b'",
    ])
    expect(outputLines('fold -sx about.txt')).toEqual([
      "fold: invalid option -- 'x'",
    ])
    expect(outputLines('fold about.txt -z')).toEqual([
      "fold: invalid option -- 'z'",
    ])
    expect(outputLines('fold nope')).toEqual([
      'fold: nope: No such file or directory',
    ])
    expect(outputLines('fold -- -w')).toEqual([
      'fold: -w: No such file or directory',
    ])
    expect(outputLines('fold -- about.txt')).toEqual(outputLines('fold about.txt'))
    expect(outputLines('fold projects')).toEqual([
      'fold: projects: Is a directory',
    ])
    expect(outputLines('fold projects/')).toEqual([
      'fold: projects/: Is a directory',
    ])
    expect(outputLines('fold about.txt/')).toEqual([
      'fold: about.txt/: Not a directory',
    ])
    expect(outputLines('fold about.txt/extra')).toEqual([
      'fold: about.txt/extra: Not a directory',
    ])
    expect(outputLines('FOLD')).toEqual(['command not found: FOLD'])
    expect(outputLines('fold | wc -l')).toEqual(['fold: missing operand'])
    expect(outputLines('echo hi | fold -w 0 | wc -l')).toEqual([
      "fold: invalid number of columns: '0'",
    ])
    expect(cwdAfter('fold -w 0 about.txt', 'projects')).toBe('projects')
    expect(themeAfter('fold -x', 'mono')).toBe('mono')
    expect(themeToStore('fold about.txt', 'amber')).toBeNull()
    expect(outputLines('fold nope').join('\n')).not.toContain('coming soon')
  })

  it('lists fold in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'fold')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Wrap lines to a maximum width')
    expect(outputLines('help')).toContain(
      `${'fold'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man fold')
    expect(page).toEqual(manCommand(['fold']))
    expect(page).toContain('    fold — Wrap lines to a maximum width')
    expect(page).toContain('    fold [-s] [-w WIDTH] [file...]')
    expect(page.join('\n')).toContain('80')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

function pasted(
  columns: readonly (readonly string[])[],
  delimiters: readonly string[] = DEFAULT_PASTE_DELIMITERS,
): string[] {
  return pasteColumns(columns, delimiters)
}

describe('paste', () => {
  const files = [
    'about.txt',
    'resume.txt',
    ...projects.map((project) => `projects/${project.name}.txt`),
  ]

  it('merges corresponding lines with a tab and pads shorter files', () => {
    expect(DEFAULT_PASTE_DELIMITERS).toEqual(['\t'])
    expect(pasteColumns([])).toEqual([])
    expect(pasteColumns([[]])).toEqual([])
    expect(pasteColumns([['a', 'b']])).toEqual(['a', 'b'])
    expect(pasteColumns([['a', 'b'], ['x']])).toEqual(['a\tx', 'b\t'])
    expect(pasteColumns([['a'], ['x', 'y', 'z']])).toEqual([
      'a\tx',
      '\ty',
      '\tz',
    ])
    expect(pasteColumns([['a', 'b'], ['x', 'y'], ['1']])).toEqual([
      'a\tx\t1',
      'b\ty\t',
    ])
    expect(pasteColumns([['', 'a'], ['x', '']])).toEqual(['\tx', 'a\t'])

    const aboutText = outputLines('cat about.txt')
    expect(outputLines('paste about.txt')).toEqual(aboutText)
    expect(outputLines('paste about.txt')[0]).toBe(about.name)
    expect(outputLines('paste   about.txt')).toEqual(
      outputLines('paste about.txt'),
    )
    expect(runLine('  paste   about.txt  ')[0]).toEqual({
      kind: 'echo',
      line: '  paste   about.txt  ',
      cwd: '',
    })
    expect(outputLines('paste about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('paste about.txt', 'projects')).toBe('projects')
    expect(themeAfter('paste about.txt', 'amber')).toBe('amber')
    expect(themeToStore('paste resume.txt', 'mono')).toBeNull()

    expect(outputLines('paste about.txt about.txt')).toEqual(
      pasted([aboutText, aboutText]),
    )
    expect(outputLines('paste about.txt about.txt')[0]).toBe(
      `${about.name}\t${about.name}`,
    )

    const resumeText = outputLines('cat resume.txt')
    expect(resumeText.length).toBeGreaterThan(aboutText.length)
    expect(outputLines('paste about.txt resume.txt')).toEqual(
      pasted([aboutText, resumeText]),
    )
    expect(outputLines('paste resume.txt about.txt')).toEqual(
      pasted([resumeText, aboutText]),
    )
    expect(outputLines('paste about.txt resume.txt')[aboutText.length]).toBe(
      `\t${resumeText[aboutText.length]}`,
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`paste ${path}`)).toEqual(text)
      expect(outputLines(`paste ${path} ${path}`)).toEqual(pasted([text, text]))
    }
  })

  it('joins with -d and cycles a delimiter list, including an empty list', () => {
    expect(pasteColumns([['a', 'b'], ['x', 'y']], [','])).toEqual([
      'a,x',
      'b,y',
    ])
    expect(pasteColumns([['a'], ['x'], ['1']], [',', ';'])).toEqual(['a,x;1'])
    expect(pasteColumns([['a'], ['x'], ['1'], ['z']], [',', ';'])).toEqual([
      'a,x;1,z',
    ])
    expect(pasteColumns([['a'], ['x']], [])).toEqual(['ax'])
    expect(pasteSerial(['a', 'b', 'c'], [',', ';'])).toEqual(['a,b;c'])
    expect(pasteSerial(['a', 'b', 'c', 'd'], [',', ';'])).toEqual(['a,b;c,d'])
    expect(pasteSerial(['a', 'b'], [])).toEqual(['ab'])
    expect(pasteSerial([])).toEqual([])
    expect(pasteSerial(['only'])).toEqual(['only'])

    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')
    expect(outputLines('paste -d , about.txt about.txt')).toEqual(
      pasted([aboutText, aboutText], [',']),
    )
    expect(outputLines('paste -d, about.txt about.txt')).toEqual(
      outputLines('paste -d , about.txt about.txt'),
    )
    expect(outputLines('paste -d ,; about.txt about.txt resume.txt')).toEqual(
      pasted([aboutText, aboutText, resumeText], [',', ';']),
    )
    expect(outputLines('paste about.txt about.txt -d ,')).toEqual(
      outputLines('paste -d , about.txt about.txt'),
    )
    expect(pasteLines(['-d', '', 'about.txt', 'about.txt'])).toEqual({
      ok: true,
      lines: pasted([aboutText, aboutText], []),
    })
    expect(pasteLines(['-d', '', '-s', 'about.txt'])).toEqual({
      ok: true,
      lines: pasteSerial(aboutText, []),
    })
    expect(outputLines('echo a | paste -d ,')).toEqual(['a'])
    expect(outputLines('seq 1 3 | paste -s -d ,')).toEqual(['1,2,3'])
    expect(outputLines('seq 1 3 | paste -s -d ,;')).toEqual(['1,2;3'])
    expect(outputLines('seq 1 4 | paste -s -d,;')).toEqual(['1,2;3,4'])
    expect(outputLines('seq 1 3 | paste -sd ,')).toEqual(['1,2,3'])
    expect(outputLines('seq 1 3 | paste -sd,')).toEqual(['1,2,3'])
  })

  it('joins every line of each file with -s', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('paste -s about.txt')).toEqual(pasteSerial(aboutText))
    expect(outputLines('paste -s about.txt')[0]).toBe(aboutText.join('\t'))
    expect(outputLines('paste -s -d , about.txt')).toEqual(
      pasteSerial(aboutText, [',']),
    )
    expect(outputLines('paste -s about.txt resume.txt')).toEqual([
      ...pasteSerial(aboutText),
      ...pasteSerial(resumeText),
    ])
    expect(outputLines('paste -s resume.txt about.txt')).toEqual([
      ...pasteSerial(resumeText),
      ...pasteSerial(aboutText),
    ])
    expect(outputLines('paste about.txt -s')).toEqual(
      outputLines('paste -s about.txt'),
    )

    for (const path of files) {
      const text = outputLines(`cat ${path}`)
      expect(outputLines(`paste -s ${path}`)).toEqual(pasteSerial(text))
      expect(outputLines(`paste -s -d , ${path}`)).toEqual(
        pasteSerial(text, [',']),
      )
    }
  })

  it('prints errors for a bad path and still merges the files that were read', () => {
    const aboutText = outputLines('cat about.txt')
    const resumeText = outputLines('cat resume.txt')

    expect(outputLines('paste about.txt projects resume.txt')).toEqual([
      'paste: projects: Is a directory',
      ...pasted([aboutText, resumeText]),
    ])
    expect(outputLines('paste nope about.txt')).toEqual([
      'paste: nope: No such file or directory',
      ...aboutText,
    ])
    expect(outputLines('paste -s about.txt projects resume.txt')).toEqual([
      'paste: projects: Is a directory',
      ...pasteSerial(aboutText),
      ...pasteSerial(resumeText),
    ])
    expect(outputLines('  paste   about.txt   resume.txt  ')).toEqual(
      outputLines('paste about.txt resume.txt'),
    )
  })

  it('resolves a path from the current directory', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('paste ../about.txt', 'projects')).toEqual(aboutText)
    expect(outputLines('paste ~/about.txt')).toEqual(aboutText)
    expect(outputLines('paste /about.txt', 'projects')).toEqual(aboutText)
    expect(outputLines('paste projects/../about.txt')).toEqual(aboutText)
    expect(outputLines('paste ~/resume.txt', 'projects')).toEqual(
      outputLines('paste resume.txt'),
    )
    expect(outputLines('paste about.txt', 'projects')).toEqual([
      'paste: about.txt: No such file or directory',
    ])
    expect(cwdAfter('paste ../about.txt', 'projects')).toBe('projects')
    expect(cwdAfter('paste nope', 'projects')).toBe('projects')
  })

  it('reads piped input when no path is given', () => {
    const aboutText = outputLines('cat about.txt')
    expect(outputLines('cat about.txt | paste')).toEqual(aboutText)
    expect(outputLines('echo hello | paste')).toEqual(['hello'])
    expect(outputLines('echo | paste')).toEqual([''])
    expect(outputLines('ls | paste')).toEqual(outputLines('ls'))
    expect(outputLines('grep nope about.txt | paste')).toEqual([])
    expect(outputLines('seq 1 3 | paste')).toEqual(['1', '2', '3'])
    expect(outputLines('seq 1 3 | paste -s')).toEqual(['1\t2\t3'])
    expect(outputLines('echo hello | paste -s')).toEqual(['hello'])
    expect(outputLines('echo | paste -s')).toEqual([''])
    expect(outputLines('grep nope about.txt | paste -s')).toEqual([])
    expect(outputLines('echo nope | paste about.txt')).toEqual(aboutText)
    expect(outputLines('cat about.txt | paste -s -d ,')).toEqual(
      pasteSerial(aboutText, [',']),
    )
    expect(outputLines('paste about.txt projects | wc -l')).toEqual([
      'paste: projects: Is a directory',
      ...aboutText,
    ])
    expect(outputLines('paste nope | wc -l')).toEqual([
      'paste: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | paste -x')).toEqual([
      "paste: invalid option -- 'x'",
    ])
    expect(outputLines('seq 1 3 | paste -s | tac')).toEqual(['1\t2\t3'])
    expect(cwdAfter('cat about.txt | paste', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | paste', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | paste', 'amber')).toBeNull()
  })

  it('reports a missing operand, a bad option, a missing path, and a directory', () => {
    expect(outputLines('paste')).toEqual(['paste: missing operand'])
    expect(outputLines('paste --')).toEqual(['paste: missing operand'])
    expect(outputLines('paste -s')).toEqual(['paste: missing operand'])
    expect(outputLines('paste -d ,')).toEqual(['paste: missing operand'])
    expect(outputLines('paste -d')).toEqual([
      "paste: option requires an argument -- 'd'",
    ])
    expect(outputLines('paste -sd')).toEqual([
      "paste: option requires an argument -- 'd'",
    ])
    expect(outputLines('paste -x about.txt')).toEqual([
      "paste: invalid option -- 'x'",
    ])
    expect(outputLines('paste -b about.txt')).toEqual([
      "paste: invalid option -- 'b'",
    ])
    expect(outputLines('paste -sx about.txt')).toEqual([
      "paste: invalid option -- 'x'",
    ])
    expect(outputLines('paste about.txt -z')).toEqual([
      "paste: invalid option -- 'z'",
    ])
    expect(outputLines('paste nope')).toEqual([
      'paste: nope: No such file or directory',
    ])
    expect(outputLines('paste -- -d')).toEqual([
      'paste: -d: No such file or directory',
    ])
    expect(outputLines('paste -- about.txt')).toEqual(
      outputLines('paste about.txt'),
    )
    expect(outputLines('paste projects')).toEqual([
      'paste: projects: Is a directory',
    ])
    expect(outputLines('paste projects/')).toEqual([
      'paste: projects/: Is a directory',
    ])
    expect(outputLines('paste about.txt/')).toEqual([
      'paste: about.txt/: Not a directory',
    ])
    expect(outputLines('paste about.txt/extra')).toEqual([
      'paste: about.txt/extra: Not a directory',
    ])
    expect(outputLines('PASTE')).toEqual(['command not found: PASTE'])
    expect(outputLines('paste | wc -l')).toEqual(['paste: missing operand'])
    expect(outputLines('echo hi | paste -d | wc -l')).toEqual([
      "paste: option requires an argument -- 'd'",
    ])
    expect(cwdAfter('paste -d', 'projects')).toBe('projects')
    expect(themeAfter('paste -x', 'mono')).toBe('mono')
    expect(themeToStore('paste about.txt', 'amber')).toBeNull()
    expect(outputLines('paste nope').join('\n')).not.toContain('coming soon')
  })

  it('lists paste in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'paste')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Merge lines of files')
    expect(outputLines('help')).toContain(
      `${'paste'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man paste')
    expect(page).toEqual(manCommand(['paste']))
    expect(page).toContain('    paste — Merge lines of files')
    expect(page).toContain('    paste [-s] [-d DELIM] [file...]')
    expect(page.join('\n')).toContain('tab')
    expect(page.join('\n')).toContain('piped input')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('diff', () => {
  const aboutText = [
    about.name,
    about.introduction,
    about.focus,
  ]
  const resumeText = resume.flatMap((section, index) => {
    const lines = [
      section.heading,
      ...section.lines.map((line) => `  ${line}`),
    ]
    return index < resume.length - 1 ? [...lines, ''] : lines
  })

  it('prints nothing for identical files and a classic diff otherwise', () => {
    expect(runLine('diff about.txt about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'diff about.txt about.txt',
      cwd: '',
    })
    expect(outputLines('diff about.txt about.txt')).toEqual([])
    expect(outputLines('  diff   about.txt   about.txt  ')).toEqual([])
    expect(outputLines('diff about.txt resume.txt')).toEqual(
      classicDiff(aboutText, resumeText),
    )
    expect(outputLines('diff about.txt resume.txt')[0]).toBe('1,3c1,7')
    expect(outputLines('diff about.txt resume.txt')).toContain('< Diogo Ramos')
    expect(outputLines('diff about.txt resume.txt')).toContain('> Education')
    expect(outputLines('diff resume.txt about.txt')).toEqual(
      classicDiff(resumeText, aboutText),
    )
    expect(outputLines('diff about.txt about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('diff about.txt resume.txt', 'projects')).toBe('projects')
    expect(themeAfter('diff about.txt resume.txt', 'amber')).toBe('amber')
    expect(themeToStore('diff about.txt resume.txt', 'mono')).toBeNull()
  })

  it('prints unified, brief, and case-insensitive diffs', () => {
    expect(outputLines('diff -u about.txt resume.txt')).toEqual(
      unifiedDiff('about.txt', 'resume.txt', aboutText, resumeText),
    )
    expect(outputLines('diff -u about.txt resume.txt')[0]).toBe('--- about.txt')
    expect(outputLines('diff -u about.txt resume.txt')[1]).toBe('+++ resume.txt')
    expect(outputLines('diff -u about.txt resume.txt')[2]).toBe('@@ -1,3 +1,7 @@')
    expect(outputLines('diff about.txt resume.txt -u')).toEqual(
      outputLines('diff -u about.txt resume.txt'),
    )
    expect(outputLines('diff -q about.txt resume.txt')).toEqual([
      'Files about.txt and resume.txt differ',
    ])
    expect(outputLines('diff -q about.txt about.txt')).toEqual([])
    expect(outputLines('diff -qi about.txt about.txt')).toEqual([])
    expect(outputLines('diff -ui about.txt resume.txt')).toEqual(
      unifiedDiff('about.txt', 'resume.txt', aboutText, resumeText, true),
    )
    expect(outputLines('diff -uq about.txt resume.txt')).toEqual([
      'Files about.txt and resume.txt differ',
    ])
    expect(outputLines('diff -- about.txt resume.txt')).toEqual(
      outputLines('diff about.txt resume.txt'),
    )
  })

  it('resolves paths from the current directory', () => {
    expect(outputLines('diff ../about.txt ../about.txt', 'projects')).toEqual([])
    expect(outputLines('diff ~/about.txt about.txt')).toEqual([])
    expect(outputLines('diff /about.txt ../about.txt', 'projects')).toEqual([])
    expect(outputLines('diff projects/../about.txt about.txt')).toEqual([])
    expect(
      outputLines('diff ../resume.txt ~/resume.txt', 'projects'),
    ).toEqual([])
    expect(outputLines('diff about.txt resume.txt', 'projects')).toEqual([
      'diff: about.txt: No such file or directory',
      'diff: resume.txt: No such file or directory',
    ])
    expect(cwdAfter('diff ../about.txt ../about.txt', 'projects')).toBe(
      'projects',
    )
  })

  it('feeds diff lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('diff about.txt resume.txt | head -n 1')).toEqual([
      '1,3c1,7',
    ])
    expect(outputLines('diff -q about.txt resume.txt | wc -l')).toEqual(['1'])
    expect(outputLines('diff about.txt about.txt | wc -l')).toEqual(['0'])
    expect(outputLines('echo nope | diff about.txt about.txt')).toEqual([])
    expect(outputLines('diff nope about.txt | wc -l')).toEqual([
      'diff: nope: No such file or directory',
    ])
    expect(outputLines('diff about.txt projects | wc -l')).toEqual([
      'diff: projects: Is a directory',
    ])
    expect(outputLines('cat about.txt | diff -x about.txt resume.txt')).toEqual([
      "diff: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | diff about.txt about.txt', 'projects')).toBe(
      'projects',
    )
    expect(themeAfter('echo hi | diff about.txt about.txt', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | diff about.txt about.txt', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand, a bad path, or a bad flag', () => {
    expect(outputLines('diff')).toEqual(['diff: missing operand'])
    expect(outputLines('diff --')).toEqual(['diff: missing operand'])
    expect(outputLines('diff about.txt')).toEqual(['diff: missing operand'])
    expect(outputLines('diff -u')).toEqual(['diff: missing operand'])
    expect(outputLines('diff about.txt resume.txt about.txt')).toEqual([
      'diff: too many arguments',
    ])
    expect(outputLines('diff -x about.txt resume.txt')).toEqual([
      "diff: invalid option -- 'x'",
    ])
    expect(outputLines('diff -uz about.txt resume.txt')).toEqual([
      "diff: invalid option -- 'z'",
    ])
    expect(outputLines('diff about.txt resume.txt -b')).toEqual([
      "diff: invalid option -- 'b'",
    ])
    expect(outputLines('diff nope about.txt')).toEqual([
      'diff: nope: No such file or directory',
    ])
    expect(outputLines('diff -- -u about.txt')).toEqual([
      'diff: -u: No such file or directory',
    ])
    expect(outputLines('diff projects about.txt')).toEqual([
      'diff: projects: Is a directory',
    ])
    expect(outputLines('diff about.txt projects/')).toEqual([
      'diff: projects/: Is a directory',
    ])
    expect(outputLines('diff about.txt/ resume.txt')).toEqual([
      'diff: about.txt/: Not a directory',
    ])
    expect(outputLines('DIFF about.txt about.txt')).toEqual([
      'command not found: DIFF',
    ])
    expect(outputLines('diff | wc -l')).toEqual(['diff: missing operand'])
    expect(cwdAfter('diff -x', 'projects')).toBe('projects')
    expect(themeAfter('diff -x', 'mono')).toBe('mono')
    expect(themeToStore('diff about.txt about.txt', 'amber')).toBeNull()
    expect(outputLines('diff nope about.txt').join('\n')).not.toContain(
      'coming soon',
    )
  })

  it('lists diff in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'diff')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Compare two files line by line')
    expect(outputLines('help')).toContain(
      `${'diff'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man diff')
    expect(page).toEqual(manCommand(['diff']))
    expect(page).toContain('    diff — Compare two files line by line')
    expect(page).toContain('    diff [-uqi] FILE1 FILE2')
    expect(page.join('\n')).toContain('classic')
    expect(page.join('\n')).toContain('unified')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('comm', () => {
  const aboutText = [
    about.name,
    about.introduction,
    about.focus,
  ]
  const resumeText = resume.flatMap((section, index) => {
    const lines = [
      section.heading,
      ...section.lines.map((line) => `  ${line}`),
    ]
    return index < resume.length - 1 ? [...lines, ''] : lines
  })

  it('prints three columns for identical files and mixed files', () => {
    expect(runLine('comm about.txt about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'comm about.txt about.txt',
      cwd: '',
    })
    expect(outputLines('comm about.txt about.txt')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(outputLines('  comm   about.txt   about.txt  ')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(outputLines('comm about.txt about.txt')[0]).toBe(
      `\t\t${aboutText[0]}`,
    )
    expect(outputLines('comm about.txt resume.txt')).toEqual(
      commColumns(aboutText, resumeText),
    )
    expect(outputLines('comm resume.txt about.txt')).toEqual(
      commColumns(resumeText, aboutText),
    )
    expect(outputLines('comm about.txt about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('comm about.txt resume.txt', 'projects')).toBe('projects')
    expect(themeAfter('comm about.txt resume.txt', 'amber')).toBe('amber')
    expect(themeToStore('comm about.txt resume.txt', 'mono')).toBeNull()
  })

  it('suppresses columns and ignores case', () => {
    expect(outputLines('comm -12 about.txt about.txt')).toEqual(
      commColumns(aboutText, aboutText, {
        showFirst: false,
        showSecond: false,
        showCommon: true,
        ignoreCase: false,
      }),
    )
    expect(outputLines('comm -23 about.txt resume.txt')).toEqual(
      commColumns(aboutText, resumeText, {
        showFirst: true,
        showSecond: false,
        showCommon: false,
        ignoreCase: false,
      }),
    )
    expect(outputLines('comm -3 about.txt resume.txt')).toEqual(
      commColumns(aboutText, resumeText, {
        showFirst: true,
        showSecond: true,
        showCommon: false,
        ignoreCase: false,
      }),
    )
    expect(outputLines('comm -123 about.txt resume.txt')).toEqual([])
    expect(outputLines('comm -12i about.txt about.txt')).toEqual(
      commColumns(aboutText, aboutText, {
        showFirst: false,
        showSecond: false,
        showCommon: true,
        ignoreCase: true,
      }),
    )
    expect(outputLines('comm about.txt resume.txt -1')).toEqual(
      commColumns(aboutText, resumeText, {
        showFirst: false,
        showSecond: true,
        showCommon: true,
        ignoreCase: false,
      }),
    )
    expect(outputLines('comm -- about.txt resume.txt')).toEqual(
      outputLines('comm about.txt resume.txt'),
    )
  })

  it('resolves paths from the current directory', () => {
    expect(outputLines('comm ../about.txt ../about.txt', 'projects')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(outputLines('comm ~/about.txt about.txt')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(outputLines('comm /about.txt ../about.txt', 'projects')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(outputLines('comm projects/../about.txt about.txt')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(
      outputLines('comm ../resume.txt ~/resume.txt', 'projects'),
    ).toEqual(commColumns(resumeText, resumeText))
    expect(outputLines('comm about.txt resume.txt', 'projects')).toEqual([
      'comm: about.txt: No such file or directory',
      'comm: resume.txt: No such file or directory',
    ])
    expect(cwdAfter('comm ../about.txt ../about.txt', 'projects')).toBe(
      'projects',
    )
  })

  it('feeds comm lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('comm about.txt about.txt | head -n 1')).toEqual([
      `\t\t${aboutText[0]}`,
    ])
    expect(outputLines('comm -12 about.txt about.txt | wc -l')).toEqual([
      String(aboutText.length),
    ])
    expect(outputLines('comm -123 about.txt resume.txt | wc -l')).toEqual(['0'])
    expect(outputLines('echo nope | comm about.txt about.txt')).toEqual(
      commColumns(aboutText, aboutText),
    )
    expect(outputLines('comm nope about.txt | wc -l')).toEqual([
      'comm: nope: No such file or directory',
    ])
    expect(outputLines('comm about.txt projects | wc -l')).toEqual([
      'comm: projects: Is a directory',
    ])
    expect(outputLines('cat about.txt | comm -x about.txt resume.txt')).toEqual([
      "comm: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | comm about.txt about.txt', 'projects')).toBe(
      'projects',
    )
    expect(themeAfter('echo hi | comm about.txt about.txt', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | comm about.txt about.txt', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand, a bad path, or a bad flag', () => {
    expect(outputLines('comm')).toEqual(['comm: missing operand'])
    expect(outputLines('comm --')).toEqual(['comm: missing operand'])
    expect(outputLines('comm about.txt')).toEqual(['comm: missing operand'])
    expect(outputLines('comm -12')).toEqual(['comm: missing operand'])
    expect(outputLines('comm about.txt resume.txt about.txt')).toEqual([
      'comm: too many arguments',
    ])
    expect(outputLines('comm -x about.txt resume.txt')).toEqual([
      "comm: invalid option -- 'x'",
    ])
    expect(outputLines('comm -12z about.txt resume.txt')).toEqual([
      "comm: invalid option -- 'z'",
    ])
    expect(outputLines('comm about.txt resume.txt -b')).toEqual([
      "comm: invalid option -- 'b'",
    ])
    expect(outputLines('comm nope about.txt')).toEqual([
      'comm: nope: No such file or directory',
    ])
    expect(outputLines('comm -- -1 about.txt')).toEqual([
      'comm: -1: No such file or directory',
    ])
    expect(outputLines('comm projects about.txt')).toEqual([
      'comm: projects: Is a directory',
    ])
    expect(outputLines('comm about.txt projects/')).toEqual([
      'comm: projects/: Is a directory',
    ])
    expect(outputLines('comm about.txt/ resume.txt')).toEqual([
      'comm: about.txt/: Not a directory',
    ])
    expect(outputLines('COMM about.txt about.txt')).toEqual([
      'command not found: COMM',
    ])
    expect(outputLines('comm | wc -l')).toEqual(['comm: missing operand'])
    expect(cwdAfter('comm -x', 'projects')).toBe('projects')
    expect(themeAfter('comm -x', 'mono')).toBe('mono')
    expect(themeToStore('comm about.txt about.txt', 'amber')).toBeNull()
    expect(outputLines('comm nope about.txt').join('\n')).not.toContain(
      'coming soon',
    )
  })

  it('lists comm in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'comm')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Compare two sorted files line by line')
    expect(outputLines('help')).toContain(
      `${'comm'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man comm')
    expect(page).toEqual(manCommand(['comm']))
    expect(page).toContain('    comm — Compare two sorted files line by line')
    expect(page).toContain('    comm [-123i] FILE1 FILE2')
    expect(page.join('\n')).toContain('tab-separated')
    expect(page.join('\n')).toContain('-i ignores case')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('stat', () => {
  const aboutText = [
    about.name,
    about.introduction,
    about.focus,
  ]
  const resumeText = resume.flatMap((section, index) => {
    const lines = [
      section.heading,
      ...section.lines.map((line) => `  ${line}`),
    ]
    return index < resume.length - 1 ? [...lines, ''] : lines
  })

  function fileLines(path: string, lines: readonly string[], terse = false) {
    return formatStat(
      {
        kind: 'file',
        path,
        bytes: utf8ByteLength(lines),
        lines: lines.length,
        words: wordCount(lines),
      },
      terse,
    )
  }

  function directoryLines(path: string, entries: number, terse = false) {
    return formatStat({ kind: 'directory', path, entries }, terse)
  }

  it('prints metadata for a regular file and a directory', () => {
    expect(runLine('stat about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'stat about.txt',
      cwd: '',
    })
    expect(outputLines('stat about.txt')).toEqual(fileLines('about.txt', aboutText))
    expect(outputLines('  stat   about.txt  ')).toEqual(
      fileLines('about.txt', aboutText),
    )
    expect(outputLines('stat about.txt')).toContain('Type: regular file')
    expect(outputLines('stat about.txt')).toContain('Access: r--r--r--')
    expect(outputLines('stat resume.txt')).toEqual(
      fileLines('resume.txt', resumeText),
    )
    expect(outputLines('stat projects')).toEqual(directoryLines('projects', 4))
    expect(outputLines('stat projects')).toContain('Type: directory')
    expect(outputLines('stat projects')).toContain('Entries: 4')
    expect(outputLines('stat projects')).toContain('Access: r-xr-xr-x')
    expect(outputLines('stat .')).toEqual(directoryLines('.', 3))
    expect(outputLines('stat about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('stat about.txt', 'projects')).toBe('projects')
    expect(themeAfter('stat about.txt', 'amber')).toBe('amber')
    expect(themeToStore('stat about.txt', 'mono')).toBeNull()
  })

  it('resolves relative paths from the root and from ~/projects', () => {
    expect(outputLines('stat ~/about.txt')).toEqual(
      fileLines('~/about.txt', aboutText),
    )
    expect(outputLines('stat ../about.txt', 'projects')).toEqual(
      fileLines('../about.txt', aboutText),
    )
    expect(outputLines('stat .', 'projects')).toEqual(directoryLines('.', 4))
    expect(outputLines('stat code-racer.txt', 'projects')).toEqual(
      fileLines('code-racer.txt', outputLines('cat code-racer.txt', 'projects')),
    )
    expect(outputLines('stat /resume.txt', 'projects')).toEqual(
      fileLines('/resume.txt', resumeText),
    )
    expect(outputLines('stat about.txt', 'projects')).toEqual([
      'stat: about.txt: No such file or directory',
    ])
    expect(cwdAfter('stat ../about.txt', 'projects')).toBe('projects')
  })

  it('prints several paths and a terse summary', () => {
    expect(outputLines('stat about.txt projects')).toEqual([
      ...fileLines('about.txt', aboutText),
      '',
      ...directoryLines('projects', 4),
    ])
    expect(outputLines('stat -t about.txt')).toEqual(
      fileLines('about.txt', aboutText, true),
    )
    expect(outputLines('stat -t about.txt projects')).toEqual([
      ...fileLines('about.txt', aboutText, true),
      ...directoryLines('projects', 4, true),
    ])
    expect(outputLines('stat about.txt -t')).toEqual(
      outputLines('stat -t about.txt'),
    )
    expect(outputLines('stat -- about.txt')).toEqual(
      outputLines('stat about.txt'),
    )
  })

  it('feeds stat lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('stat about.txt | head -n 1')).toEqual(['File: about.txt'])
    expect(outputLines('stat -t about.txt | wc -l')).toEqual(['1'])
    expect(outputLines('echo nope | stat about.txt')).toEqual(
      fileLines('about.txt', aboutText),
    )
    expect(outputLines('stat nope | wc -l')).toEqual([
      'stat: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | stat -x about.txt')).toEqual([
      "stat: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | stat about.txt', 'projects')).toBe(
      'projects',
    )
    expect(themeAfter('echo hi | stat about.txt', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | stat about.txt', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand, a bad path, or a bad flag', () => {
    expect(outputLines('stat')).toEqual(['stat: missing operand'])
    expect(outputLines('stat --')).toEqual(['stat: missing operand'])
    expect(outputLines('stat -t')).toEqual(['stat: missing operand'])
    expect(outputLines('stat -x about.txt')).toEqual([
      "stat: invalid option -- 'x'",
    ])
    expect(outputLines('stat -tz about.txt')).toEqual([
      "stat: invalid option -- 'z'",
    ])
    expect(outputLines('stat about.txt -l')).toEqual([
      "stat: invalid option -- 'l'",
    ])
    expect(outputLines('stat nope')).toEqual([
      'stat: nope: No such file or directory',
    ])
    expect(outputLines('stat -- -t')).toEqual([
      'stat: -t: No such file or directory',
    ])
    expect(outputLines('stat about.txt/')).toEqual([
      'stat: about.txt/: Not a directory',
    ])
    expect(outputLines('stat about.txt/extra')).toEqual([
      'stat: about.txt/extra: Not a directory',
    ])
    expect(outputLines('STAT about.txt')).toEqual(['command not found: STAT'])
    expect(outputLines('stat | wc -l')).toEqual(['stat: missing operand'])
    expect(cwdAfter('stat -x', 'projects')).toBe('projects')
    expect(themeAfter('stat -x', 'mono')).toBe('mono')
    expect(themeToStore('stat about.txt', 'amber')).toBeNull()
    expect(outputLines('stat nope').join('\n')).not.toContain('coming soon')
  })

  it('lists stat in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'stat')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Show file or directory metadata')
    expect(outputLines('help')).toContain(
      `${'stat'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man stat')
    expect(page).toEqual(manCommand(['stat']))
    expect(page).toContain('    stat — Show file or directory metadata')
    expect(page).toContain('    stat [-t] path...')
    expect(page.join('\n')).toContain('regular file')
    expect(page.join('\n')).toContain('UTF-8')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('du', () => {
  it('prints file and directory sizes from the current directory', () => {
    expect(runLine('du about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'du about.txt',
      cwd: '',
    })
    expect(outputLines('du about.txt')).toEqual(duLines(['about.txt']).lines)
    expect(outputLines('  du   about.txt  ')).toEqual(
      duLines(['about.txt']).lines,
    )
    expect(outputLines('du about.txt')[0]).toMatch(/^\d+\tabout\.txt$/)
    expect(outputLines('du resume.txt')).toEqual(duLines(['resume.txt']).lines)
    expect(outputLines('du projects')).toEqual(duLines(['projects']).lines)
    expect(outputLines('du')).toEqual(duLines([]).lines)
    expect(outputLines('du .')).toEqual(duLines(['.']).lines)
    expect(outputLines('du about.txt').join('\n')).not.toContain('coming soon')
    expect(cwdAfter('du about.txt', 'projects')).toBe('projects')
    expect(themeAfter('du about.txt', 'amber')).toBe('amber')
    expect(themeToStore('du about.txt', 'mono')).toBeNull()
  })

  it('resolves relative paths from the root and from ~/projects', () => {
    expect(outputLines('du ~/about.txt')).toEqual(duLines(['~/about.txt']).lines)
    expect(outputLines('du ../about.txt', 'projects')).toEqual(
      duLines(['../about.txt'], 'projects').lines,
    )
    expect(outputLines('du .', 'projects')).toEqual(
      duLines(['.'], 'projects').lines,
    )
    expect(outputLines('du code-racer.txt', 'projects')).toEqual(
      duLines(['code-racer.txt'], 'projects').lines,
    )
    expect(outputLines('du /resume.txt', 'projects')).toEqual(
      duLines(['/resume.txt'], 'projects').lines,
    )
    expect(outputLines('du about.txt', 'projects')).toEqual([
      'du: about.txt: No such file or directory',
    ])
    expect(cwdAfter('du ../about.txt', 'projects')).toBe('projects')
  })

  it('lists files, summarizes, totals, and prints several paths', () => {
    expect(outputLines('du -a projects')).toEqual(
      duLines(['-a', 'projects']).lines,
    )
    expect(outputLines('du -s')).toEqual(duLines(['-s']).lines)
    expect(outputLines('du -c about.txt resume.txt')).toEqual(
      duLines(['-c', 'about.txt', 'resume.txt']).lines,
    )
    expect(outputLines('du about.txt projects')).toEqual(
      duLines(['about.txt', 'projects']).lines,
    )
    expect(outputLines('du about.txt -s')).toEqual(outputLines('du -s about.txt'))
    expect(outputLines('du -- about.txt')).toEqual(outputLines('du about.txt'))
  })

  it('feeds du lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('du -s about.txt | wc -l')).toEqual(['1'])
    expect(outputLines('echo nope | du about.txt')).toEqual(
      duLines(['about.txt']).lines,
    )
    expect(outputLines('du nope | wc -l')).toEqual([
      'du: nope: No such file or directory',
    ])
    expect(outputLines('cat about.txt | du -x about.txt')).toEqual([
      "du: invalid option -- 'x'",
    ])
    expect(cwdAfter('cat about.txt | du about.txt', 'projects')).toBe(
      'projects',
    )
    expect(themeAfter('echo hi | du about.txt', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | du about.txt', 'amber')).toBeNull()
  })

  it('prints a shell error for a bad path or a bad flag', () => {
    expect(outputLines('du -x about.txt')).toEqual([
      "du: invalid option -- 'x'",
    ])
    expect(outputLines('du -az about.txt')).toEqual([
      "du: invalid option -- 'z'",
    ])
    expect(outputLines('du about.txt -l')).toEqual([
      "du: invalid option -- 'l'",
    ])
    expect(outputLines('du nope')).toEqual([
      'du: nope: No such file or directory',
    ])
    expect(outputLines('du -- -s')).toEqual([
      'du: -s: No such file or directory',
    ])
    expect(outputLines('du about.txt/')).toEqual([
      'du: about.txt/: Not a directory',
    ])
    expect(outputLines('du about.txt/extra')).toEqual([
      'du: about.txt/extra: Not a directory',
    ])
    expect(outputLines('DU about.txt')).toEqual(['command not found: DU'])
    expect(cwdAfter('du -x', 'projects')).toBe('projects')
    expect(themeAfter('du -x', 'mono')).toBe('mono')
    expect(themeToStore('du about.txt', 'amber')).toBeNull()
    expect(outputLines('du nope').join('\n')).not.toContain('coming soon')
  })

  it('lists du in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'du')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Show file and directory sizes')
    expect(outputLines('help')).toContain(
      `${'du'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man du')
    expect(page).toEqual(manCommand(['du']))
    expect(page).toContain('    du — Show file and directory sizes')
    expect(page).toContain('    du [-acs] [path...]')
    expect(page.join('\n')).toContain('wc -c')
    expect(page.join('\n')).toContain('ls -l')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('basename', () => {
  it('prints the last path component and an optional suffix', () => {
    expect(runLine('basename /usr/bin/sort')[0]).toEqual({
      kind: 'echo',
      line: 'basename /usr/bin/sort',
      cwd: '',
    })
    expect(outputLines('basename /usr/bin/sort')).toEqual(['sort'])
    expect(outputLines('  basename   include/stdio.h   .h  ')).toEqual(['stdio'])
    expect(outputLines('basename projects/code-racer.txt')).toEqual([
      'code-racer.txt',
    ])
    expect(outputLines('basename missing/path.txt')).toEqual(['path.txt'])
    expect(outputLines('basename /')).toEqual(['/'])
    expect(outputLines('basename foo/')).toEqual(['foo'])
    expect(outputLines('basename -a /usr/bin /usr/lib')).toEqual(['bin', 'lib'])
    expect(outputLines('basename -s .txt a.txt b.txt')).toEqual(['a', 'b'])
    expect(outputLines('basename about.txt')).toEqual(
      basenameLines(['about.txt']).lines,
    )
    expect(outputLines('basename about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('basename about.txt', 'projects')).toBe('projects')
    expect(themeAfter('basename about.txt', 'amber')).toBe('amber')
    expect(themeToStore('basename about.txt', 'green')).toBeNull()
  })

  it('does not read a pipe and stops the pipeline on an error', () => {
    expect(outputLines('basename /a/b/c | tac')).toEqual(['c'])
    expect(outputLines('echo /a/b | basename /x/y')).toEqual(['y'])
    expect(outputLines('echo /a/b | basename /x/y')).not.toContain('/a/b')
    expect(outputLines('basename /a/b | wc -l')).toEqual(['1'])
    expect(outputLines('echo /a/b | basename')).toEqual([
      'basename: missing operand',
    ])
    expect(outputLines('basename')).toEqual(['basename: missing operand'])
    expect(outputLines('basename | wc -l')).toEqual([
      'basename: missing operand',
    ])
    expect(outputLines('echo hi | basename -x /a | wc -l')).toEqual([
      "basename: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | basename /a/b', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | basename /a/b', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | basename /a/b', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand or a bad flag', () => {
    expect(outputLines('basename a b c')).toEqual([
      "basename: extra operand 'c'",
    ])
    expect(outputLines('basename -x /a/b')).toEqual([
      "basename: invalid option -- 'x'",
    ])
    expect(outputLines('basename -s')).toEqual([
      "basename: option requires an argument -- 's'",
    ])
    expect(outputLines('BASENAME /a/b')).toEqual(['command not found: BASENAME'])
    expect(cwdAfter('basename -x', 'projects')).toBe('projects')
    expect(themeAfter('basename -x', 'mono')).toBe('mono')
    expect(themeToStore('basename /a/b', 'amber')).toBeNull()
    expect(outputLines('basename').join('\n')).not.toContain('coming soon')
  })

  it('lists basename in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'basename')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print the last component of a path')
    expect(outputLines('help')).toContain(
      `${'basename'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man basename')
    expect(page).toEqual(manCommand(['basename']))
    expect(page).toContain('    basename — Print the last component of a path')
    expect(page).toContain('    basename [-a] [-s SUFFIX] NAME...')
    expect(page.join('\n')).toContain('trailing slashes')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('dirname', () => {
  it('prints the directory part of each path', () => {
    expect(runLine('dirname /usr/bin/sort')[0]).toEqual({
      kind: 'echo',
      line: 'dirname /usr/bin/sort',
      cwd: '',
    })
    expect(outputLines('dirname /usr/bin/sort')).toEqual(['/usr/bin'])
    expect(outputLines('  dirname   stdio.h  ')).toEqual(['.'])
    expect(outputLines('dirname /')).toEqual(['/'])
    expect(outputLines('dirname projects/code-racer.txt')).toEqual(['projects'])
    expect(outputLines('dirname missing/path.txt')).toEqual(['missing'])
    expect(outputLines('dirname /usr/bin /usr/lib')).toEqual(['/usr', '/usr'])
    expect(outputLines('dirname about.txt')).toEqual(
      dirnameLines(['about.txt']).lines,
    )
    expect(outputLines('dirname about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('dirname about.txt', 'projects')).toBe('projects')
    expect(themeAfter('dirname about.txt', 'amber')).toBe('amber')
    expect(themeToStore('dirname about.txt', 'green')).toBeNull()
  })

  it('does not read a pipe and stops the pipeline on an error', () => {
    expect(outputLines('dirname /a/b/c | tac')).toEqual(['/a/b'])
    expect(outputLines('echo /a/b | dirname /x/y/z')).toEqual(['/x/y'])
    expect(outputLines('echo /a/b | dirname /x/y/z')).not.toContain('/a/b')
    expect(outputLines('dirname /a/b | wc -l')).toEqual(['1'])
    expect(outputLines('echo /a/b | dirname')).toEqual([
      'dirname: missing operand',
    ])
    expect(outputLines('dirname')).toEqual(['dirname: missing operand'])
    expect(outputLines('dirname | wc -l')).toEqual(['dirname: missing operand'])
    expect(outputLines('echo hi | dirname -x /a | wc -l')).toEqual([
      "dirname: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | dirname /a/b', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | dirname /a/b', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | dirname /a/b', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand or a bad flag', () => {
    expect(outputLines('dirname -x /a/b')).toEqual([
      "dirname: invalid option -- 'x'",
    ])
    expect(outputLines('DIRNAME /a/b')).toEqual(['command not found: DIRNAME'])
    expect(cwdAfter('dirname -x', 'projects')).toBe('projects')
    expect(themeAfter('dirname -x', 'mono')).toBe('mono')
    expect(themeToStore('dirname /a/b', 'amber')).toBeNull()
    expect(outputLines('dirname').join('\n')).not.toContain('coming soon')
  })

  it('lists dirname in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'dirname')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print the directory part of a path')
    expect(outputLines('help')).toContain(
      `${'dirname'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man dirname')
    expect(page).toEqual(manCommand(['dirname']))
    expect(page).toContain('    dirname — Print the directory part of a path')
    expect(page).toContain('    dirname NAME...')
    expect(page.join('\n')).toContain('prints .')
    expect(page.join('\n')).toContain('does not read a file or a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('realpath', () => {
  it('prints the resolved absolute path from the current directory', () => {
    expect(runLine('realpath about.txt')[0]).toEqual({
      kind: 'echo',
      line: 'realpath about.txt',
      cwd: '',
    })
    expect(outputLines('realpath about.txt')).toEqual(['/about.txt'])
    expect(outputLines('  realpath   .  ')).toEqual(['/'])
    expect(outputLines('realpath projects/code-racer.txt')).toEqual([
      '/projects/code-racer.txt',
    ])
    expect(outputLines('realpath .', 'projects')).toEqual(['/projects'])
    expect(outputLines('realpath ..', 'projects')).toEqual(['/'])
    expect(outputLines('realpath ../about.txt', 'projects')).toEqual([
      '/about.txt',
    ])
    expect(outputLines('realpath ~/resume.txt', 'projects')).toEqual([
      '/resume.txt',
    ])
    expect(outputLines('realpath /about.txt', 'projects')).toEqual([
      '/about.txt',
    ])
    expect(outputLines('realpath projects/../about.txt')).toEqual(['/about.txt'])
    expect(outputLines('realpath about.txt resume.txt')).toEqual([
      '/about.txt',
      '/resume.txt',
    ])
    expect(outputLines('realpath -m missing/path.txt')).toEqual([
      '/missing/path.txt',
    ])
    expect(outputLines('realpath about.txt')).toEqual(
      realpathLines(['about.txt']).lines,
    )
    expect(outputLines('realpath about.txt').join('\n')).not.toContain(
      'coming soon',
    )
    expect(cwdAfter('realpath about.txt', 'projects')).toBe('projects')
    expect(themeAfter('realpath about.txt', 'amber')).toBe('amber')
    expect(themeToStore('realpath about.txt', 'green')).toBeNull()
  })

  it('does not read a pipe and stops the pipeline on an error', () => {
    expect(outputLines('realpath about.txt | tac')).toEqual(['/about.txt'])
    expect(outputLines('echo about.txt | realpath resume.txt')).toEqual([
      '/resume.txt',
    ])
    expect(outputLines('echo about.txt | realpath resume.txt')).not.toContain(
      'about.txt',
    )
    expect(outputLines('realpath about.txt | wc -l')).toEqual(['1'])
    expect(outputLines('echo about.txt | realpath')).toEqual([
      'realpath: missing operand',
    ])
    expect(outputLines('realpath')).toEqual(['realpath: missing operand'])
    expect(outputLines('realpath | wc -l')).toEqual([
      'realpath: missing operand',
    ])
    expect(outputLines('echo hi | realpath -x about.txt | wc -l')).toEqual([
      "realpath: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | realpath about.txt', 'projects')).toBe(
      'projects',
    )
    expect(themeAfter('echo hi | realpath about.txt', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | realpath about.txt', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand, a missing path, or a bad flag', () => {
    expect(outputLines('realpath nope')).toEqual([
      'realpath: nope: No such file or directory',
    ])
    expect(outputLines('realpath about.txt/extra')).toEqual([
      'realpath: about.txt/extra: Not a directory',
    ])
    expect(outputLines('realpath -x about.txt')).toEqual([
      "realpath: invalid option -- 'x'",
    ])
    expect(outputLines('REALPATH about.txt')).toEqual([
      'command not found: REALPATH',
    ])
    expect(cwdAfter('realpath -x', 'projects')).toBe('projects')
    expect(themeAfter('realpath -x', 'mono')).toBe('mono')
    expect(themeToStore('realpath about.txt', 'amber')).toBeNull()
    expect(outputLines('realpath').join('\n')).not.toContain('coming soon')
  })

  it('lists realpath in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'realpath')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Print the resolved absolute path')
    expect(outputLines('help')).toContain(
      `${'realpath'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man realpath')
    expect(page).toEqual(manCommand(['realpath']))
    expect(page).toContain('    realpath — Print the resolved absolute path')
    expect(page).toContain('    realpath [-m] path...')
    expect(page.join('\n')).toContain('virtual root is /')
    expect(page.join('\n')).toContain('does not read a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('which', () => {
  it('prints each known command name', () => {
    expect(runLine('which help')[0]).toEqual({
      kind: 'echo',
      line: 'which help',
      cwd: '',
    })
    expect(outputLines('which help')).toEqual(['help'])
    expect(outputLines('  which   pwd  ')).toEqual(['pwd'])
    expect(outputLines('which which type')).toEqual(['which', 'type'])
    expect(outputLines('which help')).toEqual(whichLines(['help']).lines)
    expect(outputLines('which help').join('\n')).not.toContain('coming soon')
    expect(outputLines('WHICH help')).toEqual(['command not found: WHICH'])
    expect(cwdAfter('which help', 'projects')).toBe('projects')
    expect(themeAfter('which help', 'amber')).toBe('amber')
    expect(themeToStore('which help', 'green')).toBeNull()
  })

  it('feeds located names to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('which help | tac')).toEqual(['help'])
    expect(outputLines('echo hi | which pwd')).toEqual(['pwd'])
    expect(outputLines('echo hi | which pwd')).not.toContain('hi')
    expect(outputLines('which help pwd | wc -l')).toEqual(['2'])
    expect(outputLines('echo hi | which')).toEqual(['which: missing operand'])
    expect(outputLines('which')).toEqual(['which: missing operand'])
    expect(outputLines('which | wc -l')).toEqual(['which: missing operand'])
    expect(outputLines('echo hi | which -x help | wc -l')).toEqual([
      "which: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | which help', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | which help', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | which help', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand, an unknown name, or a bad flag', () => {
    expect(outputLines('which nosuch')).toEqual(['which: nosuch: not found'])
    expect(outputLines('which help nosuch pwd')).toEqual([
      'help',
      'which: nosuch: not found',
      'pwd',
    ])
    expect(outputLines('which -x help')).toEqual([
      "which: invalid option -- 'x'",
    ])
    expect(cwdAfter('which -x', 'projects')).toBe('projects')
    expect(themeAfter('which -x', 'mono')).toBe('mono')
    expect(themeToStore('which help', 'amber')).toBeNull()
    expect(outputLines('which').join('\n')).not.toContain('coming soon')
  })

  it('lists which in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'which')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Locate a command name')
    expect(outputLines('help')).toContain(
      `${'which'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man which')
    expect(page).toEqual(manCommand(['which']))
    expect(page).toContain('    which — Locate a command name')
    expect(page).toContain('    which name...')
    expect(page.join('\n')).toContain('no PATH')
    expect(page.join('\n')).toContain('does not read a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('type', () => {
  it('reports each known name as a shell command', () => {
    expect(runLine('type help')[0]).toEqual({
      kind: 'echo',
      line: 'type help',
      cwd: '',
    })
    expect(outputLines('type help')).toEqual(['help is a shell command'])
    expect(outputLines('  type   pwd  ')).toEqual(['pwd is a shell command'])
    expect(outputLines('type which type')).toEqual([
      'which is a shell command',
      'type is a shell command',
    ])
    expect(outputLines('type -t help')).toEqual(['command'])
    expect(outputLines('type help')).toEqual(typeLines(['help']).lines)
    expect(outputLines('type help').join('\n')).not.toContain('coming soon')
    expect(outputLines('TYPE help')).toEqual(['command not found: TYPE'])
    expect(cwdAfter('type help', 'projects')).toBe('projects')
    expect(themeAfter('type help', 'amber')).toBe('amber')
    expect(themeToStore('type help', 'green')).toBeNull()
  })

  it('feeds type lines to the next stage and stops the pipeline on an error', () => {
    expect(outputLines('type help | tac')).toEqual(['help is a shell command'])
    expect(outputLines('echo hi | type pwd')).toEqual(['pwd is a shell command'])
    expect(outputLines('echo hi | type pwd')).not.toContain('hi')
    expect(outputLines('type help pwd | wc -l')).toEqual(['2'])
    expect(outputLines('echo hi | type')).toEqual(['type: missing operand'])
    expect(outputLines('type')).toEqual(['type: missing operand'])
    expect(outputLines('type | wc -l')).toEqual(['type: missing operand'])
    expect(outputLines('echo hi | type -x help | wc -l')).toEqual([
      "type: invalid option -- 'x'",
    ])
    expect(cwdAfter('echo hi | type help', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | type help', 'mono')).toBe('mono')
    expect(themeToStore('echo hi | type help', 'amber')).toBeNull()
  })

  it('prints a shell error for a missing operand, an unknown name, or a bad flag', () => {
    expect(outputLines('type nosuch')).toEqual(['type: nosuch: not found'])
    expect(outputLines('type help nosuch pwd')).toEqual([
      'help is a shell command',
      'type: nosuch: not found',
      'pwd is a shell command',
    ])
    expect(outputLines('type -x help')).toEqual([
      "type: invalid option -- 'x'",
    ])
    expect(cwdAfter('type -x', 'projects')).toBe('projects')
    expect(themeAfter('type -x', 'mono')).toBe('mono')
    expect(themeToStore('type help', 'amber')).toBeNull()
    expect(outputLines('type').join('\n')).not.toContain('coming soon')
  })

  it('lists type in help and prints its manual page', () => {
    const command = COMMANDS.find((entry) => entry.name === 'type')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))

    expect(command?.description).toBe('Show how a name is interpreted')
    expect(outputLines('help')).toContain(
      `${'type'.padEnd(width)}  ${command?.description}`,
    )
    expect(outputLines('help').map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    const page = outputLines('man type')
    expect(page).toEqual(manCommand(['type']))
    expect(page).toContain('    type — Show how a name is interpreted')
    expect(page).toContain('    type [-t] name...')
    expect(page.join('\n')).toContain('no aliases')
    expect(page.join('\n')).toContain('does not read a pipe')
    expect(page.join('\n')).not.toContain('coming soon')
  })
})

describe('man', () => {
  it('prints the manual page and keeps the directory and theme', () => {
    expect(runLine('man cd')[0]).toEqual({
      kind: 'echo',
      line: 'man cd',
      cwd: '',
    })
    expect(outputLines('man cd')).toEqual(manCommand(['cd']))
    expect(outputLines('  man   theme  ')).toEqual(manCommand(['theme']))
    expect(runLine('  man   theme  ', 'projects', [], 'amber')[0]).toEqual({
      kind: 'echo',
      line: '  man   theme  ',
      cwd: 'projects',
    })
    expect(outputLines('man pwd', 'projects', [], 'amber')).toEqual(
      manCommand(['pwd']),
    )
    expect(cwdAfter('man pwd', 'projects')).toBe('projects')
    expect(themeAfter('man theme', 'amber')).toBe('amber')
    expect(themeToStore('man theme', 'amber')).toBeNull()
    expect(outputLines('man cd').join('\n')).not.toContain('coming soon')
  })

  it('prints a shell error when the page is missing', () => {
    expect(runLine('man')[0]).toEqual({ kind: 'echo', line: 'man', cwd: '' })
    expect(outputLines('man')).toEqual(['man: what manual page do you want?'])
    expect(outputLines('  man  ')).toEqual(['man: what manual page do you want?'])
    expect(outputLines('man nosuch')).toEqual([
      'man: no manual entry for nosuch',
    ])
    expect(outputLines('man Help')).toEqual(['man: no manual entry for Help'])
    expect(outputLines('man cd extra')).toEqual(['man: too many arguments'])
    expect(outputLines('Man')).toEqual(['command not found: Man'])
    expect(cwdAfter('man nosuch', 'projects')).toBe('projects')
    expect(cwdAfter('man', 'projects')).toBe('projects')
    expect(themeAfter('man nope', 'mono')).toBe('mono')
    expect(themeToStore('man nope', 'mono')).toBeNull()
    expect(outputLines('man nosuch').join('\n')).not.toContain('coming soon')
  })

  it('lists man in help and prints a page for every listed command', () => {
    const command = COMMANDS.find((entry) => entry.name === 'man')
    const width = Math.max(...COMMANDS.map((entry) => entry.name.length))
    const listed = outputLines('help')

    expect(command?.description).toBe('Show the manual for a command')
    expect(listed).toContain(`${'man'.padEnd(width)}  ${command?.description}`)
    expect(listed.map((line) => line.split(/\s{2,}/)[0])).toEqual([
      ...KNOWN_COMMANDS,
    ])

    for (const entry of COMMANDS) {
      const lines = outputLines(`man ${entry.name}`)
      expect(lines).toEqual(manCommand([entry.name]))
      expect(lines).toContain(`    ${entry.name} — ${entry.description}`)
      expect(lines.join('\n')).not.toContain('coming soon')
    }
  })
})

describe('pipelines', () => {
  function countPiped(lines: readonly string[]): {
    lines: number
    words: number
    chars: number
  } {
    let words = 0
    let chars = 0
    for (const line of lines) {
      words += line.split(/\s+/).filter((word) => word !== '').length
      chars += line.length + 1
    }
    return { lines: lines.length, words, chars }
  }

  function pipedWc(
    counts: { lines: number; words: number; chars: number },
    fields: { lines: boolean; words: boolean; chars: boolean } = {
      lines: true,
      words: true,
      chars: true,
    },
  ): string {
    const values = [
      ...(fields.lines ? [counts.lines] : []),
      ...(fields.words ? [counts.words] : []),
      ...(fields.chars ? [counts.chars] : []),
    ]
    const width = values.reduce(
      (column, value) => Math.max(column, String(value).length),
      1,
    )
    return values.map((value) => String(value).padStart(width)).join(' ')
  }

  it('runs stages left to right and feeds printed lines forward', () => {
    const toronto = outputLines('grep -i toronto about.txt')
    expect(toronto.length).toBeGreaterThan(0)
    expect(outputLines('cat about.txt | grep -i toronto')).toEqual(toronto)
    expect(outputLines('cat about.txt | grep -i toronto | wc -l')).toEqual([
      String(toronto.length),
    ])
    expect(outputLines('ls | wc -l')).toEqual(['3'])
    expect(outputLines('ls projects | wc -l')).toEqual([
      String(projects.length),
    ])
    expect(outputLines('cat resume.txt | sort | uniq')).toEqual(
      outputLines('sort -u resume.txt'),
    )
    expect(outputLines('cat resume.txt | sort | uniq -c')).toEqual(
      collapseAdjacentLines(outputLines('sort resume.txt'), true),
    )
    expect(outputLines('sort resume.txt resume.txt | uniq')).toEqual(
      outputLines('sort -u resume.txt'),
    )
    expect(outputLines('cat about.txt | head -n 1')).toEqual(
      outputLines('head -n 1 about.txt'),
    )
    expect(outputLines('cat about.txt | tail -n 2')).toEqual(
      outputLines('tail -n 2 about.txt'),
    )
    expect(outputLines('cat about.txt | sort -r')).toEqual(
      outputLines('sort -r about.txt'),
    )
    expect(outputLines('cat about.txt | grep -n -i toronto')).toEqual(
      outputLines('grep -n -i toronto about.txt'),
    )
    expect(outputLines('echo Toronto | grep -i toronto')).toEqual(['Toronto'])
    expect(outputLines('echo hello | wc')).toEqual([
      pipedWc(countPiped(['hello'])),
    ])
    expect(outputLines('echo hello | wc -c')).toEqual(['6'])
    expect(outputLines('ls | wc')).toEqual([pipedWc(countPiped(outputLines('ls')))])
    expect(outputLines('grep nope about.txt | wc -l')).toEqual(['0'])
    expect(outputLines('grep nope about.txt | head')).toEqual([])
    expect(outputLines('grep nope about.txt | sort')).toEqual([])
    expect(outputLines('grep nope about.txt | uniq')).toEqual([])

    const entries = runLine('  ls   |   wc   -l  ')
    expect(entries[0]).toEqual({
      kind: 'echo',
      line: '  ls   |   wc   -l  ',
      cwd: '',
    })
    expect(outputLines('  ls   |   wc   -l  ')).toEqual(['3'])
    expect(outputLines('ls|wc -l')).toEqual(['3'])
    expect(outputLines('cat about.txt | grep -i toronto').join('\n')).not.toContain(
      'coming soon',
    )
  })

  it('reads a file when a filter has a path and stdin when it does not', () => {
    expect(outputLines('echo nope | grep -i toronto about.txt')).toEqual(
      outputLines('grep -i toronto about.txt'),
    )
    expect(outputLines('echo nope | wc -l about.txt')).toEqual(
      outputLines('wc -l about.txt'),
    )
    expect(outputLines('echo nope | head -n 1 about.txt')).toEqual(
      outputLines('head -n 1 about.txt'),
    )
    expect(outputLines('echo nope | tail -n 1 resume.txt')).toEqual(
      outputLines('tail -n 1 resume.txt'),
    )
    expect(outputLines('echo nope | sort -r about.txt')).toEqual(
      outputLines('sort -r about.txt'),
    )
    expect(outputLines('ls | uniq about.txt')).toEqual(
      outputLines('uniq about.txt'),
    )
    expect(outputLines('ls | cat')).toEqual(['cat: missing operand'])
    expect(outputLines('grep -i toronto | wc -l')).toEqual([
      'grep: missing operand',
    ])
    expect(outputLines('cat ../about.txt | grep -i toronto', 'projects')).toEqual(
      outputLines('grep -i toronto about.txt'),
    )
  })

  it('prints a shell error and stops the pipeline', () => {
    expect(outputLines('cat missing | wc -l')).toEqual([
      'cat: missing: No such file or directory',
    ])
    expect(outputLines('cat about.txt missing | wc -l')).toEqual(
      outputLines('cat about.txt missing'),
    )
    expect(outputLines('ls | grep')).toEqual([
      'usage: grep [-in] pattern file...',
    ])
    expect(outputLines('cat about.txt | sort -x')).toEqual([
      "sort: invalid option -- 'x'",
    ])
    expect(outputLines('ls | sort -x | wc -l')).toEqual([
      "sort: invalid option -- 'x'",
    ])
    expect(outputLines('cat about.txt | nosuch | wc')).toEqual([
      'command not found: nosuch',
    ])
    expect(outputLines('ls | wc -x')).toEqual(["wc: invalid option -- 'x'"])
    expect(outputLines('ls | head -n 0')).toEqual([
      "head: invalid number of lines: '0'",
    ])
    expect(outputLines('ls | uniq a b')).toEqual(['uniq: too many arguments'])
    expect(outputLines('cd nope | pwd')).toEqual([
      'cd: nope: No such file or directory',
    ])
    expect(outputLines('sort foo about.txt | wc -l')).toEqual(
      outputLines('sort foo about.txt'),
    )
    expect(cwdAfter('cat missing | wc -l', 'projects')).toBe('projects')
    expect(themeAfter('cat missing | wc -l', 'amber')).toBe('amber')
    expect(themeToStore('cat missing | wc -l', 'amber')).toBeNull()
  })

  it('prints a syntax error for an empty stage', () => {
    for (const line of ['ls |', '| wc', 'ls | | wc', 'ls||wc', '|', ' | ']) {
      expect(runLine(line)[0]).toEqual({ kind: 'echo', line, cwd: '' })
      expect(outputLines(line)).toEqual([pipelineSyntaxError])
      expect(cwdAfter(line, 'projects')).toBe('projects')
      expect(themeAfter(line, 'mono')).toBe('mono')
      expect(themeToStore(line, 'mono')).toBeNull()
    }
  })

  it('keeps the directory, theme, and earlier scrollback', () => {
    expect(cwdAfter('cd projects | pwd')).toBe('')
    expect(outputLines('cd projects | pwd')).toEqual(['~'])
    expect(cwdAfter('ls | wc -l', 'projects')).toBe('projects')
    expect(themeAfter('echo hi | theme amber', 'green')).toBe('green')
    expect(themeToStore('echo hi | theme amber', 'green')).toBeNull()
    expect(outputLines('echo hi | theme amber', '', [], 'green')).toEqual([
      'theme set to amber',
    ])
    expect(
      applyLine([{ kind: 'output', line: 'kept' }], 'echo hi | clear'),
    ).toEqual([
      { kind: 'output', line: 'kept' },
      { kind: 'echo', line: 'echo hi | clear', cwd: '' },
    ])
    expect(applyLine([{ kind: 'output', line: 'kept' }], 'clear')).toEqual([])
  })

  it('notes pipes in the manual pages for help and the text filters', () => {
    expect(outputLines('man help').join('\n')).toContain('syntax error')
    expect(outputLines('man help').join('\n')).toContain('|')
    for (const name of ['head', 'tail', 'wc', 'grep', 'sort', 'uniq', 'nl', 'rev', 'tac', 'cut', 'tr', 'fold', 'paste']) {
      expect(outputLines(`man ${name}`).join('\n')).toContain('piped input')
    }
  })
})
