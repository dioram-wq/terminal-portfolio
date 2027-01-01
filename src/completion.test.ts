import { describe, expect, it } from 'vitest'
import { KNOWN_COMMANDS } from './commandParser.ts'
import { completeCommand } from './completion.ts'
import { projects } from './content.ts'
import type { DirectoryEntry } from './filesystem.ts'

describe('completeCommand', () => {
  it('completes a single match to the command name and a trailing space', () => {
    expect(completeCommand('proj')).toEqual({
      line: 'projects ',
      matches: ['projects'],
    })

    expect(completeCommand('help')).toEqual({
      line: 'help ',
      matches: ['help'],
    })

    expect(completeCommand('re', ['resume'])).toEqual({
      line: 'resume ',
      matches: ['resume'],
    })
  })

  it('completes several matches to the longest common prefix', () => {
    expect(completeCommand('he', ['help', 'hello', 'projects'])).toEqual({
      line: 'hel',
      matches: ['help', 'hello'],
    })

    expect(completeCommand('hel', ['help', 'hello'])).toEqual({
      line: 'hel',
      matches: ['help', 'hello'],
    })

    expect(completeCommand('g', ['git', 'git-status'])).toEqual({
      line: 'git',
      matches: ['git', 'git-status'],
    })
  })

  it('completes ls and cat from the shared command list', () => {
    expect(completeCommand('l')).toEqual({
      line: 'ls ',
      matches: ['ls'],
    })

    expect(completeCommand('cat')).toEqual({
      line: 'cat ',
      matches: ['cat'],
    })

    expect(completeCommand('c')).toEqual({
      line: 'c',
      matches: ['clear', 'cat', 'cut', 'comm', 'cd', 'cal'],
    })
  })

  it('completes cd and pwd from the shared command list', () => {
    expect(completeCommand('cd')).toEqual({
      line: 'cd ',
      matches: ['cd'],
    })

    expect(completeCommand('pw')).toEqual({
      line: 'pwd ',
      matches: ['pwd'],
    })
  })

  it('completes history from the shared command list', () => {
    expect(completeCommand('hist')).toEqual({
      line: 'history ',
      matches: ['history'],
    })

    expect(completeCommand('h')).toEqual({
      line: 'h',
      matches: ['help', 'head', 'history', 'hostname'],
    })
  })

  it('completes theme and its theme names', () => {
    expect(completeCommand('th')).toEqual({
      line: 'theme ',
      matches: ['theme'],
    })

    expect(completeCommand('theme')).toEqual({
      line: 'theme ',
      matches: ['theme'],
    })

    expect(completeCommand('theme a')).toEqual({
      line: 'theme amber ',
      matches: ['amber'],
    })

    expect(completeCommand('theme amber')).toEqual({
      line: 'theme amber ',
      matches: ['amber'],
    })

    expect(completeCommand('theme g')).toEqual({
      line: 'theme green ',
      matches: ['green'],
    })

    expect(completeCommand('theme m')).toEqual({
      line: 'theme mono ',
      matches: ['mono'],
    })

    expect(completeCommand('theme ')).toEqual({
      line: 'theme ',
      matches: ['green', 'amber', 'mono'],
    })

    expect(completeCommand('theme nope')).toEqual({
      line: 'theme nope',
      matches: [],
    })

    expect(completeCommand('theme Green')).toEqual({
      line: 'theme Green',
      matches: [],
    })

    expect(completeCommand('theme amber extra')).toEqual({
      line: 'theme amber extra',
      matches: [],
    })

    expect(completeCommand('theme', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'theme ',
        matches: ['theme'],
      },
    )
  })

  it('completes tree from the shared command list', () => {
    expect(completeCommand('tr')).toEqual({
      line: 'tr',
      matches: ['tr', 'tree'],
    })

    expect(completeCommand('tree')).toEqual({
      line: 'tree ',
      matches: ['tree'],
    })

    expect(completeCommand('t')).toEqual({
      line: 't',
      matches: ['tail', 'tac', 'tr', 'type', 'tree', 'theme'],
    })
  })

  it('completes man and the command name after it', () => {
    expect(completeCommand('m')).toEqual({
      line: 'man ',
      matches: ['man'],
    })

    expect(completeCommand('ma')).toEqual({
      line: 'man ',
      matches: ['man'],
    })

    expect(completeCommand('man')).toEqual({
      line: 'man ',
      matches: ['man'],
    })

    expect(completeCommand('man l')).toEqual({
      line: 'man ls ',
      matches: ['ls'],
    })

    expect(completeCommand('man ls')).toEqual({
      line: 'man ls ',
      matches: ['ls'],
    })

    expect(completeCommand('man h')).toEqual({
      line: 'man h',
      matches: ['help', 'head', 'history', 'hostname'],
    })

    expect(completeCommand('man he', ['help', 'hello', 'history'])).toEqual({
      line: 'man hel',
      matches: ['help', 'hello'],
    })

    expect(completeCommand('man ')).toEqual({
      line: 'man ',
      matches: [...KNOWN_COMMANDS],
    })

    expect(completeCommand('man man')).toEqual({
      line: 'man man ',
      matches: ['man'],
    })

    expect(completeCommand('man nosuch')).toEqual({
      line: 'man nosuch',
      matches: [],
    })

    expect(completeCommand('man Help')).toEqual({
      line: 'man Help',
      matches: [],
    })

    expect(completeCommand('man ls extra')).toEqual({
      line: 'man ls extra',
      matches: [],
    })

    expect(completeCommand('man c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'man c',
        matches: ['clear', 'cat', 'cut', 'comm', 'cd', 'cal'],
      },
    )

    expect(completeCommand('man p', ['pwd', 'projects', 'help'])).toEqual({
      line: 'man p',
      matches: ['pwd', 'projects'],
    })
  })

  it('completes neofetch from the shared command list', () => {
    expect(completeCommand('neo')).toEqual({
      line: 'neofetch ',
      matches: ['neofetch'],
    })

    expect(completeCommand('neofetch')).toEqual({
      line: 'neofetch ',
      matches: ['neofetch'],
    })

    expect(completeCommand('n')).toEqual({
      line: 'n',
      matches: ['nl', 'neofetch'],
    })

    expect(completeCommand('neofetch extra')).toEqual({
      line: 'neofetch extra',
      matches: [],
    })
  })

  it('completes cal from the shared command list', () => {
    expect(completeCommand('cal')).toEqual({
      line: 'cal ',
      matches: ['cal'],
    })

    expect(completeCommand('ca')).toEqual({
      line: 'ca',
      matches: ['cat', 'cal'],
    })

    expect(completeCommand('cal 2 2024')).toEqual({
      line: 'cal 2 2024',
      matches: [],
    })

    expect(completeCommand('man cal')).toEqual({
      line: 'man cal ',
      matches: ['cal'],
    })

    expect(completeCommand('man ca')).toEqual({
      line: 'man ca',
      matches: ['cat', 'cal'],
    })
  })

  it('completes date from the shared command list', () => {
    expect(completeCommand('d')).toEqual({
      line: 'd',
      matches: ['diff', 'du', 'dirname', 'date'],
    })

    expect(completeCommand('da')).toEqual({
      line: 'date ',
      matches: ['date'],
    })

    expect(completeCommand('date')).toEqual({
      line: 'date ',
      matches: ['date'],
    })

    expect(completeCommand('date +%Y')).toEqual({
      line: 'date +%Y',
      matches: [],
    })

    expect(completeCommand('man d')).toEqual({
      line: 'man d',
      matches: ['diff', 'du', 'dirname', 'date'],
    })

    expect(completeCommand('man da')).toEqual({
      line: 'man date ',
      matches: ['date'],
    })
  })

  it('completes whoami and echo from the shared command list', () => {
    expect(completeCommand('who')).toEqual({
      line: 'whoami ',
      matches: ['whoami'],
    })

    expect(completeCommand('ec')).toEqual({
      line: 'echo ',
      matches: ['echo'],
    })

    expect(completeCommand('echo hello')).toEqual({
      line: 'echo hello',
      matches: [],
    })
  })

  it('completes id from the shared command list', () => {
    expect(completeCommand('i')).toEqual({
      line: 'id ',
      matches: ['id'],
    })

    expect(completeCommand('id')).toEqual({
      line: 'id ',
      matches: ['id'],
    })

    expect(completeCommand('id visitor')).toEqual({
      line: 'id visitor',
      matches: [],
    })

    expect(completeCommand('man i')).toEqual({
      line: 'man id ',
      matches: ['id'],
    })

    expect(completeCommand('man id')).toEqual({
      line: 'man id ',
      matches: ['id'],
    })
  })

  it('completes uptime from the shared command list', () => {
    expect(completeCommand('upt')).toEqual({
      line: 'uptime ',
      matches: ['uptime'],
    })

    expect(completeCommand('uptime')).toEqual({
      line: 'uptime ',
      matches: ['uptime'],
    })

    expect(completeCommand('uptime -p')).toEqual({
      line: 'uptime -p',
      matches: [],
    })

    expect(completeCommand('man upt')).toEqual({
      line: 'man uptime ',
      matches: ['uptime'],
    })

    expect(completeCommand('man uptime')).toEqual({
      line: 'man uptime ',
      matches: ['uptime'],
    })
  })

  it('completes hostname and uname from the shared command list', () => {
    expect(completeCommand('host')).toEqual({
      line: 'hostname ',
      matches: ['hostname'],
    })

    expect(completeCommand('hostname')).toEqual({
      line: 'hostname ',
      matches: ['hostname'],
    })

    expect(completeCommand('una')).toEqual({
      line: 'uname ',
      matches: ['uname'],
    })

    expect(completeCommand('uname')).toEqual({
      line: 'uname ',
      matches: ['uname'],
    })

    expect(completeCommand('man host')).toEqual({
      line: 'man hostname ',
      matches: ['hostname'],
    })

    expect(completeCommand('man una')).toEqual({
      line: 'man uname ',
      matches: ['uname'],
    })
  })

  it('leaves the input unchanged when nothing matches', () => {
    expect(completeCommand('vim')).toEqual({ line: 'vim', matches: [] })
    expect(completeCommand('zzz', ['help', 'projects'])).toEqual({
      line: 'zzz',
      matches: [],
    })
  })

  it('completes an empty input to the longest prefix of every command', () => {
    expect(completeCommand('')).toEqual({
      line: '',
      matches: [...KNOWN_COMMANDS],
    })

    expect(completeCommand('', ['help', 'hello'])).toEqual({
      line: 'hel',
      matches: ['help', 'hello'],
    })
  })

  it('leaves a line that already has arguments alone', () => {
    expect(completeCommand('help extra')).toEqual({
      line: 'help extra',
      matches: [],
    })

    expect(completeCommand('projects web cli')).toEqual({
      line: 'projects web cli',
      matches: [],
    })

    expect(completeCommand('about ')).toEqual({
      line: 'about ',
      matches: [],
    })
  })
})

const sampleEntries: readonly DirectoryEntry[] = [
  { name: 'alpha.txt', kind: 'file' },
  { name: 'alpine', kind: 'directory' },
  { name: 'altar', kind: 'directory' },
  { name: 'beta.txt', kind: 'file' },
]

function sampleDirectory(path: string): readonly DirectoryEntry[] | null {
  if (path === '.' || path === './') {
    return sampleEntries
  }
  if (path === 'docs' || path === 'docs/') {
    return [
      { name: 'glossary.txt', kind: 'file' },
      { name: 'guide.txt', kind: 'file' },
    ]
  }
  return null
}

function sortedNames(names: readonly string[]): string[] {
  return [...names].sort((left, right) => {
    if (left < right) {
      return -1
    }
    if (left > right) {
      return 1
    }
    return 0
  })
}

function sharedPrefix(names: readonly string[]): string {
  let prefix = names[0] ?? ''
  for (const name of names) {
    let index = 0
    while (
      index < prefix.length &&
      index < name.length &&
      prefix[index] === name[index]
    ) {
      index += 1
    }
    prefix = prefix.slice(0, index)
  }
  return prefix
}

describe('path completion', () => {
  it('completes a single matching file or directory', () => {
    expect(completeCommand('cat ab')).toEqual({
      line: 'cat about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('ls ab')).toEqual({
      line: 'ls about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('cd pro')).toEqual({
      line: 'cd projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('ls  pro')).toEqual({
      line: 'ls  projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('ls about.txt re')).toEqual({
      line: 'ls about.txt resume.txt',
      matches: ['resume.txt'],
    })
  })

  it('fills the longest shared prefix of several matches', () => {
    const context = { listDirectory: sampleDirectory }

    expect(completeCommand('cat a', KNOWN_COMMANDS, context)).toEqual({
      line: 'cat al',
      matches: ['alpha.txt', 'alpine/', 'altar/'],
    })

    expect(completeCommand('cat al', KNOWN_COMMANDS, context)).toEqual({
      line: 'cat al',
      matches: ['alpha.txt', 'alpine/', 'altar/'],
    })

    expect(completeCommand('cat docs/', KNOWN_COMMANDS, context)).toEqual({
      line: 'cat docs/g',
      matches: ['glossary.txt', 'guide.txt'],
    })

    expect(completeCommand('cat docs/gu', KNOWN_COMMANDS, context)).toEqual({
      line: 'cat docs/guide.txt',
      matches: ['guide.txt'],
    })

    const projectFiles = sortedNames(
      projects.map((project) => `${project.name}.txt`),
    )
    expect(completeCommand('cat projects/')).toEqual({
      line: `cat projects/${sharedPrefix(projectFiles)}`,
      matches: projectFiles,
    })

    expect(completeCommand('cat ')).toEqual({
      line: 'cat ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })
  })

  it('completes names inside a nested directory', () => {
    const nested = projects
      .map((project) => `${project.name}.txt`)
      .filter((name) => name.startsWith('al'))
    expect(nested).toHaveLength(1)

    expect(completeCommand('cat projects/al')).toEqual({
      line: `cat projects/${nested[0]}`,
      matches: nested,
    })

    expect(completeCommand('ls ./projects/c')).toEqual({
      line: 'ls ./projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(completeCommand('cat ~/ab')).toEqual({
      line: 'cat ~/about.txt',
      matches: ['about.txt'],
    })
  })

  it('completes only directories for cd', () => {
    const context = { listDirectory: sampleDirectory }

    expect(completeCommand('cd a', KNOWN_COMMANDS, context)).toEqual({
      line: 'cd al',
      matches: ['alpine/', 'altar/'],
    })

    expect(completeCommand('cd alp', KNOWN_COMMANDS, context)).toEqual({
      line: 'cd alpine/',
      matches: ['alpine/'],
    })

    expect(completeCommand('cd b', KNOWN_COMMANDS, context)).toEqual({
      line: 'cd b',
      matches: [],
    })

    expect(completeCommand('cat b', KNOWN_COMMANDS, context)).toEqual({
      line: 'cat beta.txt',
      matches: ['beta.txt'],
    })

    expect(completeCommand('cd a')).toEqual({
      line: 'cd a',
      matches: [],
    })

    expect(completeCommand('cd ')).toEqual({
      line: 'cd projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('cd projects/')).toEqual({
      line: 'cd projects/',
      matches: [],
    })

    expect(completeCommand('cat a')).toEqual({
      line: 'cat about.txt',
      matches: ['about.txt'],
    })
  })

  it('leaves the input unchanged when nothing matches', () => {
    expect(completeCommand('cat zz')).toEqual({
      line: 'cat zz',
      matches: [],
    })

    expect(completeCommand('ls missing/a')).toEqual({
      line: 'ls missing/a',
      matches: [],
    })

    expect(completeCommand('cd about.txt')).toEqual({
      line: 'cd about.txt',
      matches: [],
    })

    expect(completeCommand('cat about.txt/')).toEqual({
      line: 'cat about.txt/',
      matches: [],
    })

    expect(completeCommand('pwd about')).toEqual({
      line: 'pwd about',
      matches: [],
    })
  })

  it('completes paths relative to the current directory', () => {
    const cwd = 'projects'

    expect(completeCommand('cat c', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'cat code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(completeCommand('cat ab', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'cat ab',
      matches: [],
    })

    expect(completeCommand('cd p', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'cd p',
      matches: [],
    })

    expect(completeCommand('cat ../ab', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'cat ../about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('ls ../r', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'ls ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('cd ../p', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'cd ../projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('cat /re', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'cat /resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('proj', KNOWN_COMMANDS, { cwd })).toEqual({
      line: 'projects ',
      matches: ['projects'],
    })
  })

  it('completes tree paths relative to the current directory', () => {
    expect(completeCommand('tree pro')).toEqual({
      line: 'tree projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('tree ab')).toEqual({
      line: 'tree about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('tree ')).toEqual({
      line: 'tree ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('tree c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'tree code-racer.txt',
        matches: ['code-racer.txt'],
      },
    )

    expect(
      completeCommand('tree ../p', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'tree ../projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('tree ~/r')).toEqual({
      line: 'tree ~/resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('tree zz')).toEqual({
      line: 'tree zz',
      matches: [],
    })
  })

  it('completes wc and its path argument', () => {
    expect(completeCommand('wc')).toEqual({
      line: 'wc ',
      matches: ['wc'],
    })

    expect(completeCommand('w')).toEqual({
      line: 'w',
      matches: ['wc', 'which', 'whoami'],
    })

    expect(completeCommand('wc ab')).toEqual({
      line: 'wc about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('wc -l ab')).toEqual({
      line: 'wc -l about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('wc pro')).toEqual({
      line: 'wc projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('wc ')).toEqual({
      line: 'wc ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('wc c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'wc code-racer.txt',
        matches: ['code-racer.txt'],
      },
    )

    expect(completeCommand('wc ../r', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'wc ../resume.txt',
        matches: ['resume.txt'],
      },
    )

    expect(completeCommand('wc ~/ab')).toEqual({
      line: 'wc ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('wc zz')).toEqual({
      line: 'wc zz',
      matches: [],
    })

    expect(completeCommand('man w')).toEqual({
      line: 'man w',
      matches: ['wc', 'which', 'whoami'],
    })

    expect(completeCommand('man wc')).toEqual({
      line: 'man wc ',
      matches: ['wc'],
    })
  })

  it('completes head and tail and their path arguments', () => {
    expect(completeCommand('head')).toEqual({
      line: 'head ',
      matches: ['head'],
    })

    expect(completeCommand('hea')).toEqual({
      line: 'head ',
      matches: ['head'],
    })

    expect(completeCommand('tail')).toEqual({
      line: 'tail ',
      matches: ['tail'],
    })

    expect(completeCommand('ta')).toEqual({
      line: 'ta',
      matches: ['tail', 'tac'],
    })

    expect(completeCommand('h')).toEqual({
      line: 'h',
      matches: ['help', 'head', 'history', 'hostname'],
    })

    expect(completeCommand('t')).toEqual({
      line: 't',
      matches: ['tail', 'tac', 'tr', 'type', 'tree', 'theme'],
    })

    expect(completeCommand('head ab')).toEqual({
      line: 'head about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('head -n 2 ab')).toEqual({
      line: 'head -n 2 about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('head -n2 ab')).toEqual({
      line: 'head -n2 about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('tail pro')).toEqual({
      line: 'tail projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('head ')).toEqual({
      line: 'head ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('tail ')).toEqual({
      line: 'tail ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(
      completeCommand('tail c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'tail code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('head ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'head ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('tail ~/ab')).toEqual({
      line: 'tail ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('head zz')).toEqual({
      line: 'head zz',
      matches: [],
    })

    expect(completeCommand('man hea')).toEqual({
      line: 'man head ',
      matches: ['head'],
    })

    expect(completeCommand('man ta')).toEqual({
      line: 'man ta',
      matches: ['tail', 'tac'],
    })

    expect(completeCommand('man h')).toEqual({
      line: 'man h',
      matches: ['help', 'head', 'history', 'hostname'],
    })
  })

  it('completes grep and its path argument', () => {
    expect(completeCommand('grep')).toEqual({
      line: 'grep ',
      matches: ['grep'],
    })

    expect(completeCommand('gr')).toEqual({
      line: 'grep ',
      matches: ['grep'],
    })

    expect(completeCommand('g')).toEqual({
      line: 'grep ',
      matches: ['grep'],
    })

    expect(completeCommand('grep ab')).toEqual({
      line: 'grep about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('grep -i ab')).toEqual({
      line: 'grep -i about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('grep -n Diogo ab')).toEqual({
      line: 'grep -n Diogo about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('grep -in pattern pro')).toEqual({
      line: 'grep -in pattern projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('grep pattern ')).toEqual({
      line: 'grep pattern ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('grep pattern projects/c')).toEqual({
      line: 'grep pattern projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('grep c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'grep code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('grep ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'grep ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('grep ~/ab')).toEqual({
      line: 'grep ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('grep zz')).toEqual({
      line: 'grep zz',
      matches: [],
    })

    expect(completeCommand('man gr')).toEqual({
      line: 'man grep ',
      matches: ['grep'],
    })

    expect(completeCommand('man grep')).toEqual({
      line: 'man grep ',
      matches: ['grep'],
    })
  })

  it('completes sort and its path argument', () => {
    expect(completeCommand('sort')).toEqual({
      line: 'sort ',
      matches: ['sort'],
    })

    expect(completeCommand('so')).toEqual({
      line: 'sort ',
      matches: ['sort'],
    })

    expect(completeCommand('s')).toEqual({
      line: 's',
      matches: ['sort', 'seq', 'stat'],
    })

    expect(completeCommand('sort ab')).toEqual({
      line: 'sort about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('sort -r ab')).toEqual({
      line: 'sort -r about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('sort -u pro')).toEqual({
      line: 'sort -u projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('sort -ru ')).toEqual({
      line: 'sort -ru ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('sort projects/c')).toEqual({
      line: 'sort projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('sort c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'sort code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('sort ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'sort ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('sort ~/ab')).toEqual({
      line: 'sort ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('sort zz')).toEqual({
      line: 'sort zz',
      matches: [],
    })

    expect(completeCommand('man so')).toEqual({
      line: 'man sort ',
      matches: ['sort'],
    })

    expect(completeCommand('man sort')).toEqual({
      line: 'man sort ',
      matches: ['sort'],
    })

    expect(completeCommand('man s')).toEqual({
      line: 'man s',
      matches: ['sort', 'seq', 'stat'],
    })
  })

  it('completes uniq and its path argument', () => {
    expect(completeCommand('uniq')).toEqual({
      line: 'uniq ',
      matches: ['uniq'],
    })

    expect(completeCommand('un')).toEqual({
      line: 'un',
      matches: ['uniq', 'uname'],
    })

    expect(completeCommand('u')).toEqual({
      line: 'u',
      matches: ['uniq', 'uname', 'uptime'],
    })

    expect(completeCommand('uniq ab')).toEqual({
      line: 'uniq about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('uniq -c ab')).toEqual({
      line: 'uniq -c about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('uniq -c pro')).toEqual({
      line: 'uniq -c projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('uniq -c ')).toEqual({
      line: 'uniq -c ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('uniq projects/c')).toEqual({
      line: 'uniq projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('uniq c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'uniq code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('uniq ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'uniq ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('uniq ~/ab')).toEqual({
      line: 'uniq ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('uniq zz')).toEqual({
      line: 'uniq zz',
      matches: [],
    })

    expect(completeCommand('man u')).toEqual({
      line: 'man u',
      matches: ['uniq', 'uname', 'uptime'],
    })

    expect(completeCommand('man uniq')).toEqual({
      line: 'man uniq ',
      matches: ['uniq'],
    })

    expect(completeCommand('man un')).toEqual({
      line: 'man un',
      matches: ['uniq', 'uname'],
    })
  })

  it('completes nl and its path argument', () => {
    expect(completeCommand('nl')).toEqual({
      line: 'nl ',
      matches: ['nl'],
    })

    expect(completeCommand('nl ab')).toEqual({
      line: 'nl about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('nl pro')).toEqual({
      line: 'nl projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('nl ')).toEqual({
      line: 'nl ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('nl projects/c')).toEqual({
      line: 'nl projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(completeCommand('nl c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'nl code-racer.txt',
        matches: ['code-racer.txt'],
      },
    )

    expect(
      completeCommand('nl ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'nl ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('nl ~/ab')).toEqual({
      line: 'nl ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('nl zz')).toEqual({
      line: 'nl zz',
      matches: [],
    })

    expect(completeCommand('man nl')).toEqual({
      line: 'man nl ',
      matches: ['nl'],
    })

    expect(completeCommand('man n')).toEqual({
      line: 'man n',
      matches: ['nl', 'neofetch'],
    })
  })

  it('completes rev and its path argument', () => {
    expect(completeCommand('rev')).toEqual({
      line: 'rev ',
      matches: ['rev'],
    })

    expect(completeCommand('r')).toEqual({
      line: 're',
      matches: ['resume', 'rev', 'realpath'],
    })

    expect(completeCommand('re')).toEqual({
      line: 're',
      matches: ['resume', 'rev', 'realpath'],
    })

    expect(completeCommand('res')).toEqual({
      line: 'resume ',
      matches: ['resume'],
    })

    expect(completeCommand('rev ab')).toEqual({
      line: 'rev about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('rev pro')).toEqual({
      line: 'rev projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('rev ')).toEqual({
      line: 'rev ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('rev projects/c')).toEqual({
      line: 'rev projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(completeCommand('rev c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'rev code-racer.txt',
        matches: ['code-racer.txt'],
      },
    )

    expect(
      completeCommand('rev ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'rev ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('rev ~/ab')).toEqual({
      line: 'rev ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('rev zz')).toEqual({
      line: 'rev zz',
      matches: [],
    })

    expect(completeCommand('man rev')).toEqual({
      line: 'man rev ',
      matches: ['rev'],
    })

    expect(completeCommand('man r')).toEqual({
      line: 'man re',
      matches: ['resume', 'rev', 'realpath'],
    })
  })

  it('completes tac and its path argument', () => {
    expect(completeCommand('tac')).toEqual({
      line: 'tac ',
      matches: ['tac'],
    })

    expect(completeCommand('tac ab')).toEqual({
      line: 'tac about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('tac pro')).toEqual({
      line: 'tac projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('tac ')).toEqual({
      line: 'tac ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('tac projects/c')).toEqual({
      line: 'tac projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(completeCommand('tac c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'tac code-racer.txt',
        matches: ['code-racer.txt'],
      },
    )

    expect(
      completeCommand('tac ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'tac ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('tac ~/ab')).toEqual({
      line: 'tac ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('tac zz')).toEqual({
      line: 'tac zz',
      matches: [],
    })

    expect(completeCommand('man tac')).toEqual({
      line: 'man tac ',
      matches: ['tac'],
    })

    expect(completeCommand('man t')).toEqual({
      line: 'man t',
      matches: ['tail', 'tac', 'tr', 'type', 'tree', 'theme'],
    })
  })

  it('completes cut and its path argument', () => {
    expect(completeCommand('cu')).toEqual({
      line: 'cut ',
      matches: ['cut'],
    })

    expect(completeCommand('cut')).toEqual({
      line: 'cut ',
      matches: ['cut'],
    })

    expect(completeCommand('cut ab')).toEqual({
      line: 'cut about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('cut -c 1 ab')).toEqual({
      line: 'cut -c 1 about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('cut -c1,3 pro')).toEqual({
      line: 'cut -c1,3 projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('cut -d: -f1 pro')).toEqual({
      line: 'cut -d: -f1 projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('cut -s -f 2 ab')).toEqual({
      line: 'cut -s -f 2 about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('cut ')).toEqual({
      line: 'cut ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('cut projects/c')).toEqual({
      line: 'cut projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(completeCommand('cut c', KNOWN_COMMANDS, { cwd: 'projects' })).toEqual(
      {
        line: 'cut code-racer.txt',
        matches: ['code-racer.txt'],
      },
    )

    expect(
      completeCommand('cut ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'cut ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('cut ~/ab')).toEqual({
      line: 'cut ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('cut zz')).toEqual({
      line: 'cut zz',
      matches: [],
    })

    expect(completeCommand('man cu')).toEqual({
      line: 'man cut ',
      matches: ['cut'],
    })

    expect(completeCommand('man cut')).toEqual({
      line: 'man cut ',
      matches: ['cut'],
    })
  })

  it('completes tr from the shared command list', () => {
    expect(completeCommand('tr')).toEqual({
      line: 'tr',
      matches: ['tr', 'tree'],
    })

    expect(completeCommand('tr ')).toEqual({
      line: 'tr ',
      matches: [],
    })

    expect(completeCommand('tr a-z')).toEqual({
      line: 'tr a-z',
      matches: [],
    })

    expect(completeCommand('man tr')).toEqual({
      line: 'man tr',
      matches: ['tr', 'tree'],
    })

    expect(completeCommand('man t')).toEqual({
      line: 'man t',
      matches: ['tail', 'tac', 'tr', 'type', 'tree', 'theme'],
    })
  })

  it('completes seq from the shared command list', () => {
    expect(completeCommand('seq')).toEqual({
      line: 'seq ',
      matches: ['seq'],
    })

    expect(completeCommand('se')).toEqual({
      line: 'seq ',
      matches: ['seq'],
    })

    expect(completeCommand('seq 1 5')).toEqual({
      line: 'seq 1 5',
      matches: [],
    })

    expect(completeCommand('man seq')).toEqual({
      line: 'man seq ',
      matches: ['seq'],
    })

    expect(completeCommand('man se')).toEqual({
      line: 'man seq ',
      matches: ['seq'],
    })
  })

  it('completes fold and its path argument', () => {
    expect(completeCommand('fo')).toEqual({
      line: 'fold ',
      matches: ['fold'],
    })

    expect(completeCommand('fold')).toEqual({
      line: 'fold ',
      matches: ['fold'],
    })

    expect(completeCommand('fold ab')).toEqual({
      line: 'fold about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('fold -w 40 ab')).toEqual({
      line: 'fold -w 40 about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('fold -s -w 10 pro')).toEqual({
      line: 'fold -s -w 10 projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('fold -w40 pro')).toEqual({
      line: 'fold -w40 projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('fold ')).toEqual({
      line: 'fold ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('fold projects/c')).toEqual({
      line: 'fold projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('fold c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'fold code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('fold ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'fold ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('fold ~/ab')).toEqual({
      line: 'fold ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('fold zz')).toEqual({
      line: 'fold zz',
      matches: [],
    })

    expect(completeCommand('man fo')).toEqual({
      line: 'man fold ',
      matches: ['fold'],
    })

    expect(completeCommand('man fold')).toEqual({
      line: 'man fold ',
      matches: ['fold'],
    })

    expect(completeCommand('man f')).toEqual({
      line: 'man f',
      matches: ['fold', 'find'],
    })
  })

  it('completes paste and its path argument', () => {
    expect(completeCommand('pas')).toEqual({
      line: 'paste ',
      matches: ['paste'],
    })

    expect(completeCommand('paste')).toEqual({
      line: 'paste ',
      matches: ['paste'],
    })

    expect(completeCommand('paste ab')).toEqual({
      line: 'paste about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('paste -d , ab')).toEqual({
      line: 'paste -d , about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('paste -s -d , pro')).toEqual({
      line: 'paste -s -d , projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('paste -d, pro')).toEqual({
      line: 'paste -d, projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('paste ')).toEqual({
      line: 'paste ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('paste projects/c')).toEqual({
      line: 'paste projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('paste c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'paste code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('paste ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'paste ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('paste ~/ab')).toEqual({
      line: 'paste ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('paste zz')).toEqual({
      line: 'paste zz',
      matches: [],
    })

    expect(completeCommand('man pas')).toEqual({
      line: 'man paste ',
      matches: ['paste'],
    })

    expect(completeCommand('man paste')).toEqual({
      line: 'man paste ',
      matches: ['paste'],
    })

    expect(completeCommand('man pa')).toEqual({
      line: 'man paste ',
      matches: ['paste'],
    })
  })

  it('completes diff and its path arguments', () => {
    expect(completeCommand('dif')).toEqual({
      line: 'diff ',
      matches: ['diff'],
    })

    expect(completeCommand('diff')).toEqual({
      line: 'diff ',
      matches: ['diff'],
    })

    expect(completeCommand('di')).toEqual({
      line: 'di',
      matches: ['diff', 'dirname'],
    })

    expect(completeCommand('diff ab')).toEqual({
      line: 'diff about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('diff about.txt re')).toEqual({
      line: 'diff about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('diff -u ab')).toEqual({
      line: 'diff -u about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('diff -qi pro')).toEqual({
      line: 'diff -qi projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('diff ')).toEqual({
      line: 'diff ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('diff about.txt ')).toEqual({
      line: 'diff about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('diff projects/c')).toEqual({
      line: 'diff projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('diff c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'diff code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('diff ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'diff ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('diff ~/ab')).toEqual({
      line: 'diff ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('diff zz')).toEqual({
      line: 'diff zz',
      matches: [],
    })

    expect(completeCommand('man dif')).toEqual({
      line: 'man diff ',
      matches: ['diff'],
    })

    expect(completeCommand('man diff')).toEqual({
      line: 'man diff ',
      matches: ['diff'],
    })

    expect(completeCommand('man di')).toEqual({
      line: 'man di',
      matches: ['diff', 'dirname'],
    })
  })

  it('completes comm and its path arguments', () => {
    expect(completeCommand('com')).toEqual({
      line: 'comm ',
      matches: ['comm'],
    })

    expect(completeCommand('comm')).toEqual({
      line: 'comm ',
      matches: ['comm'],
    })

    expect(completeCommand('co')).toEqual({
      line: 'comm ',
      matches: ['comm'],
    })

    expect(completeCommand('comm ab')).toEqual({
      line: 'comm about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('comm about.txt re')).toEqual({
      line: 'comm about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('comm -12 ab')).toEqual({
      line: 'comm -12 about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('comm -12i pro')).toEqual({
      line: 'comm -12i projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('comm ')).toEqual({
      line: 'comm ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('comm about.txt ')).toEqual({
      line: 'comm about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('comm projects/c')).toEqual({
      line: 'comm projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('comm c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'comm code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('comm ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'comm ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('comm ~/ab')).toEqual({
      line: 'comm ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('comm zz')).toEqual({
      line: 'comm zz',
      matches: [],
    })

    expect(completeCommand('man com')).toEqual({
      line: 'man comm ',
      matches: ['comm'],
    })

    expect(completeCommand('man comm')).toEqual({
      line: 'man comm ',
      matches: ['comm'],
    })

    expect(completeCommand('man co')).toEqual({
      line: 'man comm ',
      matches: ['comm'],
    })
  })

  it('completes stat and its path arguments', () => {
    expect(completeCommand('st')).toEqual({
      line: 'stat ',
      matches: ['stat'],
    })

    expect(completeCommand('stat')).toEqual({
      line: 'stat ',
      matches: ['stat'],
    })

    expect(completeCommand('sta')).toEqual({
      line: 'stat ',
      matches: ['stat'],
    })

    expect(completeCommand('stat ab')).toEqual({
      line: 'stat about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('stat about.txt re')).toEqual({
      line: 'stat about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('stat -t ab')).toEqual({
      line: 'stat -t about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('stat -t pro')).toEqual({
      line: 'stat -t projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('stat ')).toEqual({
      line: 'stat ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('stat about.txt ')).toEqual({
      line: 'stat about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('stat projects/c')).toEqual({
      line: 'stat projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('stat c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'stat code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('stat ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'stat ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('stat ~/ab')).toEqual({
      line: 'stat ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('stat zz')).toEqual({
      line: 'stat zz',
      matches: [],
    })

    expect(completeCommand('man sta')).toEqual({
      line: 'man stat ',
      matches: ['stat'],
    })

    expect(completeCommand('man stat')).toEqual({
      line: 'man stat ',
      matches: ['stat'],
    })

    expect(completeCommand('man st')).toEqual({
      line: 'man stat ',
      matches: ['stat'],
    })
  })

  it('completes du and its path arguments', () => {
    expect(completeCommand('du')).toEqual({
      line: 'du ',
      matches: ['du'],
    })

    expect(completeCommand('du ab')).toEqual({
      line: 'du about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('du about.txt re')).toEqual({
      line: 'du about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('du -s ab')).toEqual({
      line: 'du -s about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('du -a pro')).toEqual({
      line: 'du -a projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('du ')).toEqual({
      line: 'du ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('du about.txt ')).toEqual({
      line: 'du about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('du projects/c')).toEqual({
      line: 'du projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('du c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'du code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('du ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'du ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('du ~/ab')).toEqual({
      line: 'du ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('du zz')).toEqual({
      line: 'du zz',
      matches: [],
    })

    expect(completeCommand('man du')).toEqual({
      line: 'man du ',
      matches: ['du'],
    })
  })

  it('completes basename and its path arguments', () => {
    expect(completeCommand('base')).toEqual({
      line: 'basename ',
      matches: ['basename'],
    })

    expect(completeCommand('basename')).toEqual({
      line: 'basename ',
      matches: ['basename'],
    })

    expect(completeCommand('b')).toEqual({
      line: 'basename ',
      matches: ['basename'],
    })

    expect(completeCommand('basename ab')).toEqual({
      line: 'basename about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('basename about.txt re')).toEqual({
      line: 'basename about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('basename -a ab')).toEqual({
      line: 'basename -a about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('basename -s .txt pro')).toEqual({
      line: 'basename -s .txt projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('basename ')).toEqual({
      line: 'basename ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('basename about.txt ')).toEqual({
      line: 'basename about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('basename projects/c')).toEqual({
      line: 'basename projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('basename c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'basename code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('basename ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'basename ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('basename ~/ab')).toEqual({
      line: 'basename ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('basename zz')).toEqual({
      line: 'basename zz',
      matches: [],
    })

    expect(completeCommand('man base')).toEqual({
      line: 'man basename ',
      matches: ['basename'],
    })

    expect(completeCommand('man basename')).toEqual({
      line: 'man basename ',
      matches: ['basename'],
    })
  })

  it('completes dirname and its path arguments', () => {
    expect(completeCommand('dir')).toEqual({
      line: 'dirname ',
      matches: ['dirname'],
    })

    expect(completeCommand('dirname')).toEqual({
      line: 'dirname ',
      matches: ['dirname'],
    })

    expect(completeCommand('dirname ab')).toEqual({
      line: 'dirname about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('dirname about.txt re')).toEqual({
      line: 'dirname about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('dirname pro')).toEqual({
      line: 'dirname projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('dirname ')).toEqual({
      line: 'dirname ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('dirname about.txt ')).toEqual({
      line: 'dirname about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('dirname projects/c')).toEqual({
      line: 'dirname projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('dirname c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'dirname code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('dirname ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'dirname ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('dirname ~/ab')).toEqual({
      line: 'dirname ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('dirname zz')).toEqual({
      line: 'dirname zz',
      matches: [],
    })

    expect(completeCommand('man dir')).toEqual({
      line: 'man dirname ',
      matches: ['dirname'],
    })

    expect(completeCommand('man dirname')).toEqual({
      line: 'man dirname ',
      matches: ['dirname'],
    })
  })

  it('completes realpath and its path arguments', () => {
    expect(completeCommand('real')).toEqual({
      line: 'realpath ',
      matches: ['realpath'],
    })

    expect(completeCommand('realpath')).toEqual({
      line: 'realpath ',
      matches: ['realpath'],
    })

    expect(completeCommand('rea')).toEqual({
      line: 'realpath ',
      matches: ['realpath'],
    })

    expect(completeCommand('realpath ab')).toEqual({
      line: 'realpath about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('realpath about.txt re')).toEqual({
      line: 'realpath about.txt resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('realpath -m pro')).toEqual({
      line: 'realpath -m projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('realpath ')).toEqual({
      line: 'realpath ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('realpath about.txt ')).toEqual({
      line: 'realpath about.txt ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('realpath projects/c')).toEqual({
      line: 'realpath projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('realpath c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'realpath code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('realpath ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'realpath ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('realpath ~/ab')).toEqual({
      line: 'realpath ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('realpath zz')).toEqual({
      line: 'realpath zz',
      matches: [],
    })

    expect(completeCommand('man real')).toEqual({
      line: 'man realpath ',
      matches: ['realpath'],
    })

    expect(completeCommand('man realpath')).toEqual({
      line: 'man realpath ',
      matches: ['realpath'],
    })
  })

  it('completes which and type and their command-name arguments', () => {
    expect(completeCommand('wh')).toEqual({
      line: 'wh',
      matches: ['which', 'whoami'],
    })

    expect(completeCommand('whi')).toEqual({
      line: 'which ',
      matches: ['which'],
    })

    expect(completeCommand('which')).toEqual({
      line: 'which ',
      matches: ['which'],
    })

    expect(completeCommand('ty')).toEqual({
      line: 'type ',
      matches: ['type'],
    })

    expect(completeCommand('type')).toEqual({
      line: 'type ',
      matches: ['type'],
    })

    expect(completeCommand('which he')).toEqual({
      line: 'which he',
      matches: ['help', 'head'],
    })

    expect(completeCommand('which help')).toEqual({
      line: 'which help ',
      matches: ['help'],
    })

    expect(completeCommand('which help pw')).toEqual({
      line: 'which help pwd ',
      matches: ['pwd'],
    })

    expect(completeCommand('type -t he')).toEqual({
      line: 'type -t he',
      matches: ['help', 'head'],
    })

    expect(completeCommand('type pwd')).toEqual({
      line: 'type pwd ',
      matches: ['pwd'],
    })

    expect(completeCommand('which ')).toEqual({
      line: 'which ',
      matches: [...KNOWN_COMMANDS],
    })

    expect(completeCommand('type zz')).toEqual({
      line: 'type zz',
      matches: [],
    })

    expect(completeCommand('man which')).toEqual({
      line: 'man which ',
      matches: ['which'],
    })

    expect(completeCommand('man type')).toEqual({
      line: 'man type ',
      matches: ['type'],
    })
  })

  it('completes find and its path argument', () => {
    const projectFiles = [...projects]
      .map((project) => `${project.name}.txt`)
      .sort()

    expect(completeCommand('find')).toEqual({
      line: 'find ',
      matches: ['find'],
    })

    expect(completeCommand('fi')).toEqual({
      line: 'find ',
      matches: ['find'],
    })

    expect(completeCommand('f')).toEqual({
      line: 'f',
      matches: ['fold', 'find'],
    })

    expect(completeCommand('find ab')).toEqual({
      line: 'find about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('find pro')).toEqual({
      line: 'find projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('find -name *.txt pro')).toEqual({
      line: 'find -name *.txt projects/',
      matches: ['projects/'],
    })

    expect(completeCommand('find -type f ab')).toEqual({
      line: 'find -type f about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('find ')).toEqual({
      line: 'find ',
      matches: ['about.txt', 'projects/', 'resume.txt'],
    })

    expect(completeCommand('find projects/')).toEqual({
      line: 'find projects/',
      matches: projectFiles,
    })

    expect(completeCommand('find projects/c')).toEqual({
      line: 'find projects/code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('find c', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'find code-racer.txt',
      matches: ['code-racer.txt'],
    })

    expect(
      completeCommand('find ../r', KNOWN_COMMANDS, { cwd: 'projects' }),
    ).toEqual({
      line: 'find ../resume.txt',
      matches: ['resume.txt'],
    })

    expect(completeCommand('find ~/ab')).toEqual({
      line: 'find ~/about.txt',
      matches: ['about.txt'],
    })

    expect(completeCommand('find zz')).toEqual({
      line: 'find zz',
      matches: [],
    })

    expect(completeCommand('man fi')).toEqual({
      line: 'man find ',
      matches: ['find'],
    })

    expect(completeCommand('man find')).toEqual({
      line: 'man find ',
      matches: ['find'],
    })
  })
})
