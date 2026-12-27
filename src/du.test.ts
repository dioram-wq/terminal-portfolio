import { describe, expect, it } from 'vitest'
import { duLines } from './du.ts'
import {
  catLines,
  lsLines,
  usageTree,
  wcLines,
} from './filesystem.ts'

const about = catLines(['about.txt']).lines
const resume = catLines(['resume.txt']).lines
const projectFiles = [
  'algo-visualizer.txt',
  'code-racer.txt',
  'pc-build-planner.txt',
  'terminal-portfolio.txt',
] as const

function fileSize(path: string, cwd = ''): number {
  const line = wcLines(['-c', path], cwd).lines[0] ?? ''
  return Number(line.trim().split(/\s+/)[0])
}

function longSize(path: string, cwd = ''): number {
  const line = lsLines(['-l', path], cwd).lines[0] ?? ''
  return Number(line.trim().split(/\s+/)[1])
}

function usageLine(size: number, path: string): string {
  return `${size}\t${path}`
}

const aboutSize = fileSize('about.txt')
const resumeSize = fileSize('resume.txt')
const projectSizes = Object.fromEntries(
  projectFiles.map((name) => [name, fileSize(`projects/${name}`)]),
) as Record<(typeof projectFiles)[number], number>
const projectsSize = projectFiles.reduce(
  (total, name) => total + projectSizes[name],
  0,
)
const rootSize = aboutSize + resumeSize + projectsSize

describe('usageTree', () => {
  it('reports file sizes that match wc -c and ls -l', () => {
    expect(usageTree('about.txt')).toEqual({
      ok: true,
      node: {
        name: 'about.txt',
        kind: 'file',
        size: aboutSize,
        children: [],
      },
    })
    expect(aboutSize).toBe(longSize('about.txt'))
    expect(fileSize('resume.txt')).toBe(longSize('resume.txt'))
    expect(aboutSize).toBe(
      about.reduce((total, line) => total + line.length + 1, 0),
    )
    expect(resumeSize).toBe(
      resume.reduce((total, line) => total + line.length + 1, 0),
    )
  })

  it('sums descendant file sizes for a directory', () => {
    const projects = usageTree('projects')
    expect(projects.ok).toBe(true)
    if (!projects.ok) {
      return
    }
    expect(projects.node.kind).toBe('directory')
    expect(projects.node.size).toBe(projectsSize)
    expect(projects.node.children.map((child) => child.name)).toEqual([
      ...projectFiles,
    ])

    const root = usageTree('.')
    expect(root.ok).toBe(true)
    if (!root.ok) {
      return
    }
    expect(root.node.size).toBe(rootSize)
    expect(root.node.children.map((child) => child.name)).toEqual([
      'about.txt',
      'projects',
      'resume.txt',
    ])
  })

  it('reports missing paths and paths that walk through a file', () => {
    expect(usageTree('nope')).toEqual({ ok: false, reason: 'missing' })
    expect(usageTree('about.txt/')).toEqual({
      ok: false,
      reason: 'not_directory',
    })
    expect(usageTree('.', 'projects')).toEqual(usageTree('projects'))
  })
})

describe('duLines', () => {
  it('prints a file size that matches wc -c and ls -l', () => {
    expect(duLines(['about.txt'])).toEqual({
      ok: true,
      lines: [usageLine(aboutSize, 'about.txt')],
    })
    expect(duLines(['resume.txt'])).toEqual({
      ok: true,
      lines: [usageLine(resumeSize, 'resume.txt')],
    })
    expect(aboutSize).toBe(fileSize('about.txt'))
    expect(aboutSize).toBe(longSize('about.txt'))
  })

  it('lists subdirectories, then the argument, and defaults to the current directory', () => {
    expect(duLines([])).toEqual({
      ok: true,
      lines: [
        usageLine(projectsSize, './projects'),
        usageLine(rootSize, '.'),
      ],
    })
    expect(duLines(['.'])).toEqual(duLines([]))
    expect(duLines(['projects'])).toEqual({
      ok: true,
      lines: [usageLine(projectsSize, 'projects')],
    })
    expect(duLines(['projects/'])).toEqual({
      ok: true,
      lines: [usageLine(projectsSize, 'projects/')],
    })
    expect(duLines(['~'])).toEqual({
      ok: true,
      lines: [
        usageLine(projectsSize, '~/projects'),
        usageLine(rootSize, '~'),
      ],
    })
    expect(duLines(['/'])).toEqual({
      ok: true,
      lines: [
        usageLine(projectsSize, '/projects'),
        usageLine(rootSize, '/'),
      ],
    })
  })

  it('resolves relative paths from the root and from ~/projects', () => {
    expect(duLines(['about.txt'], '')).toEqual({
      ok: true,
      lines: [usageLine(aboutSize, 'about.txt')],
    })
    expect(duLines(['~/about.txt'])).toEqual({
      ok: true,
      lines: [usageLine(aboutSize, '~/about.txt')],
    })
    expect(duLines(['../about.txt'], 'projects')).toEqual({
      ok: true,
      lines: [usageLine(aboutSize, '../about.txt')],
    })
    expect(duLines(['.'], 'projects')).toEqual({
      ok: true,
      lines: [usageLine(projectsSize, '.')],
    })
    expect(duLines(['code-racer.txt'], 'projects')).toEqual({
      ok: true,
      lines: [usageLine(projectSizes['code-racer.txt'], 'code-racer.txt')],
    })
    expect(duLines(['~/projects'], 'projects')).toEqual({
      ok: true,
      lines: [usageLine(projectsSize, '~/projects')],
    })
    expect(duLines(['/resume.txt'], 'projects')).toEqual({
      ok: true,
      lines: [usageLine(resumeSize, '/resume.txt')],
    })
  })

  it('lists files with -a, summarizes with -s, and totals with -c', () => {
    expect(duLines(['-a', 'projects'])).toEqual({
      ok: true,
      lines: [
        ...projectFiles.map((name) =>
          usageLine(projectSizes[name], `projects/${name}`),
        ),
        usageLine(projectsSize, 'projects'),
      ],
    })
    expect(duLines(['-a'])).toEqual({
      ok: true,
      lines: [
        usageLine(aboutSize, './about.txt'),
        ...projectFiles.map((name) =>
          usageLine(projectSizes[name], `./projects/${name}`),
        ),
        usageLine(projectsSize, './projects'),
        usageLine(resumeSize, './resume.txt'),
        usageLine(rootSize, '.'),
      ],
    })
    expect(duLines(['-s'])).toEqual({
      ok: true,
      lines: [usageLine(rootSize, '.')],
    })
    expect(duLines(['-s', 'about.txt', 'projects'])).toEqual({
      ok: true,
      lines: [
        usageLine(aboutSize, 'about.txt'),
        usageLine(projectsSize, 'projects'),
      ],
    })
    expect(duLines(['-c', 'about.txt', 'resume.txt'])).toEqual({
      ok: true,
      lines: [
        usageLine(aboutSize, 'about.txt'),
        usageLine(resumeSize, 'resume.txt'),
        usageLine(aboutSize + resumeSize, 'total'),
      ],
    })
    expect(duLines(['-sc', 'about.txt', 'projects'])).toEqual({
      ok: true,
      lines: [
        usageLine(aboutSize, 'about.txt'),
        usageLine(projectsSize, 'projects'),
        usageLine(aboutSize + projectsSize, 'total'),
      ],
    })
    expect(duLines(['-as', 'projects']).lines).toEqual(
      duLines(['-s', 'projects']).lines,
    )
    expect(duLines(['about.txt', '-s']).lines).toEqual(
      duLines(['-s', 'about.txt']).lines,
    )
    expect(duLines(['-aa', 'about.txt']).lines).toEqual(
      duLines(['-a', 'about.txt']).lines,
    )
    expect(duLines(['--', 'about.txt']).lines).toEqual(
      duLines(['about.txt']).lines,
    )
  })

  it('prints each path and reports missing paths and unknown flags', () => {
    expect(duLines(['about.txt', 'projects', 'resume.txt'])).toEqual({
      ok: true,
      lines: [
        usageLine(aboutSize, 'about.txt'),
        usageLine(projectsSize, 'projects'),
        usageLine(resumeSize, 'resume.txt'),
      ],
    })
    expect(duLines(['-x', 'about.txt'])).toEqual({
      ok: false,
      lines: ["du: invalid option -- 'x'"],
    })
    expect(duLines(['-az', 'about.txt'])).toEqual({
      ok: false,
      lines: ["du: invalid option -- 'z'"],
    })
    expect(duLines(['about.txt', '-l'])).toEqual({
      ok: false,
      lines: ["du: invalid option -- 'l'"],
    })
    expect(duLines(['nope'])).toEqual({
      ok: false,
      lines: ['du: nope: No such file or directory'],
    })
    expect(duLines(['--', '-s'])).toEqual({
      ok: false,
      lines: ['du: -s: No such file or directory'],
    })
    expect(duLines(['about.txt/'])).toEqual({
      ok: false,
      lines: ['du: about.txt/: Not a directory'],
    })
    expect(duLines(['about.txt/extra'])).toEqual({
      ok: false,
      lines: ['du: about.txt/extra: Not a directory'],
    })
    expect(duLines(['about.txt', 'nope', 'projects'])).toEqual({
      ok: false,
      lines: [
        usageLine(aboutSize, 'about.txt'),
        'du: nope: No such file or directory',
        usageLine(projectsSize, 'projects'),
      ],
    })
    expect(duLines(['-c', 'about.txt', 'nope'])).toEqual({
      ok: false,
      lines: [
        usageLine(aboutSize, 'about.txt'),
        'du: nope: No such file or directory',
        usageLine(aboutSize, 'total'),
      ],
    })
    expect(duLines(['-c', 'nope'])).toEqual({
      ok: false,
      lines: ['du: nope: No such file or directory'],
    })
  })
})
