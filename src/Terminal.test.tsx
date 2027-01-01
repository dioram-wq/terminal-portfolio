import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { COMMANDS } from './commandParser.ts'
import { about, projects, resume } from './content.ts'
import { calendarLines } from './cal.ts'
import { formatDate } from './date.ts'
import './index.css'
import { Terminal } from './Terminal.tsx'
import { shellName, shellUser } from './runLine.ts'
import { THEME_STORAGE_KEY } from './theme.ts'

afterEach(() => {
  cleanup()
  localStorage.removeItem(THEME_STORAGE_KEY)
  delete document.documentElement.dataset.theme
})

function promptPaths(): string[] {
  return [...document.querySelectorAll('.terminal__path')].map(
    (element) => element.textContent ?? '',
  )
}

function runCommand(input: HTMLElement, line: string) {
  fireEvent.change(input, { target: { value: line } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

function outputTexts(): string[] {
  return [...document.querySelectorAll('.terminal__line--output')].map(
    (element) => element.textContent ?? '',
  )
}

function commandTexts(): string[] {
  return [...document.querySelectorAll('.terminal__command')].map(
    (element) => element.textContent ?? '',
  )
}

function numberedHistory(): string[] {
  return outputTexts().filter((line) => /^\s+\d+\s{2}/.test(line))
}

function scrollPane(): HTMLElement {
  const pane = document.querySelector('.terminal__scroll')
  if (!(pane instanceof HTMLElement)) {
    throw new Error('missing scroll pane')
  }
  return pane
}

function linkStyle(selector: string): CSSStyleDeclaration | undefined {
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSStyleRule)) {
        continue
      }
      const selectors = rule.selectorText.split(',').map((part) => part.trim())
      if (selectors.includes(selector)) {
        return rule.style
      }
    }
  }
  return undefined
}

describe('Terminal', () => {
  it('shows a welcome message and a prompt', () => {
    render(<Terminal />)

    expect(
      screen.getByRole('main', { name: 'Terminal portfolio' }),
    ).toBeTruthy()
    expect(screen.getByText('Welcome to the terminal portfolio.')).toBeTruthy()
    expect(screen.getByText('visitor@portfolio')).toBeTruthy()
    expect(screen.getByText('$')).toBeTruthy()
  })

  it('focuses the command input on load', () => {
    render(<Terminal />)

    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Command' }),
    )
  })

  it('appends a typed command to the log when Enter is pressed', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'resume' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByText('resume')).toBeTruthy()
    expect(screen.getByRole('log').textContent).toContain('Education')
    expect(input).toHaveProperty('value', '')
  })

  it('prints command not found for an unknown command', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'vim -la' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByText('vim -la')).toBeTruthy()
    expect(screen.getByText('command not found: vim')).toBeTruthy()
  })

  it('lists every known command when help is run', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    for (const command of COMMANDS) {
      expect(log.textContent).toContain(command.name)
      expect(log.textContent).toContain(command.description)
    }
  })

  it('prints the about introduction', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'about' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    expect(screen.getByText('about')).toBeTruthy()
    expect(log.textContent).toContain(about.name)
    expect(log.textContent).toContain(about.introduction)
    expect(log.textContent).toContain(about.focus)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('lists each project with a clickable GitHub link', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'projects' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    for (const project of projects) {
      expect(log.textContent).toContain(project.name)
      expect(log.textContent).toContain(project.description)
      const link = screen.getByRole('link', { name: project.url })
      expect(link.getAttribute('href')).toBe(project.url)
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })

  it('lists the virtual root when ls is run', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'ls' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    expect(screen.getByText('ls')).toBeTruthy()
    expect(log.textContent).toContain('about.txt')
    expect(log.textContent).toContain('projects/')
    expect(log.textContent).toContain('resume.txt')
  })

  it('prints a project file and link when cat is run', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const project = projects[0]

    fireEvent.change(input, {
      target: { value: `cat projects/${project.name}.txt` },
    })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    expect(log.textContent).toContain(project.description)
    const link = screen.getByRole('link', { name: project.url })
    expect(link.getAttribute('href')).toBe(project.url)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('renders URLs as anchors and leaves trailing punctuation in the text', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const line = 'See https://example.com/docs. (http://example.org/a)'

    runCommand(input, `echo ${line}`)

    expect(outputTexts()).toEqual([line])

    const docs = screen.getByRole('link', { name: 'https://example.com/docs' })
    expect(docs.tagName).toBe('A')
    expect(docs.getAttribute('href')).toBe('https://example.com/docs')
    expect(docs.getAttribute('target')).toBe('_blank')
    expect(docs.getAttribute('rel')).toBe('noopener noreferrer')
    expect(docs.classList.contains('terminal__link')).toBe(true)
    expect(docs.textContent).toBe('https://example.com/docs')
    expect(docs.tabIndex).toBe(0)

    const other = screen.getByRole('link', { name: 'http://example.org/a' })
    expect(other.getAttribute('href')).toBe('http://example.org/a')
    expect(other.getAttribute('target')).toBe('_blank')
    expect(other.getAttribute('rel')).toBe('noopener noreferrer')
    expect(other.textContent).toBe('http://example.org/a')

    const output = docs.parentElement
    expect(output).toBeTruthy()
    expect(getComputedStyle(docs).color).toBe(getComputedStyle(output!).color)
    expect(getComputedStyle(docs).fontFamily).toBe(
      getComputedStyle(output!).fontFamily,
    )
    expect(getComputedStyle(docs).textDecorationLine).toBe('none')

    const hover = linkStyle('.terminal__link:hover')
    const focus = linkStyle('.terminal__link:focus')
    expect(hover?.textDecorationLine).toBe('underline')
    expect(focus?.textDecorationLine).toBe('underline')

    docs.focus()
    expect(document.activeElement).toBe(docs)
    expect(getComputedStyle(docs).textDecorationLine).toBe('underline')

    runCommand(input, 'theme amber')
    expect(getComputedStyle(docs).color).toBe(getComputedStyle(output!).color)

    runCommand(input, 'echo https://example.com/docs. | wc -c')
    expect(outputTexts().at(-1)).toBe('26')
  })

  it('prints shell errors for cat', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'cat' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('cat: missing operand')).toBeTruthy()

    fireEvent.change(input, { target: { value: 'cat projects' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('cat: projects: Is a directory')).toBeTruthy()

    fireEvent.change(input, { target: { value: 'cat foo' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('cat: foo: No such file or directory')).toBeTruthy()
  })

  it('completes ls when Tab is pressed', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'l' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)

    expect(input).toHaveProperty('value', 'ls ')
    expect(input).toHaveProperty('selectionStart', 'ls '.length)
    expect(screen.getByRole('log').textContent).toBe('')

    fireEvent.change(input, { target: { value: 'c' } })
    fireEvent.keyDown(input, { key: 'Tab' })

    expect(input).toHaveProperty('value', 'c')
    const log = screen.getByRole('log').textContent
    expect(log).toContain('clear')
    expect(log).toContain('cat')
  })

  it('prints the resume sections', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'resume' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    expect(screen.getByText('resume')).toBeTruthy()
    for (const section of resume) {
      expect(log.textContent).toContain(section.heading)
      for (const line of section.lines) {
        expect(log.textContent).toContain(line)
      }
    }
    expect(log.textContent).not.toContain('coming soon')
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('lists resume when help is run', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const resumeCommand = COMMANDS.find((command) => command.name === 'resume')

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log')
    expect(log.textContent).toContain('resume')
    expect(log.textContent).toContain(resumeCommand?.description)
  })

  it('clears the scrollback and keeps the prompt usable', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'about' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText(about.name)).toBeTruthy()

    fireEvent.change(input, { target: { value: 'clear' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByRole('log').textContent).toBe('')
    expect(input).toHaveProperty('value', '')
    expect(screen.getByText('visitor@portfolio')).toBeTruthy()
    expect(screen.queryByText(about.name)).toBeNull()

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByText('help')).toBeTruthy()
    expect(screen.getByRole('log').textContent).toContain('List available commands')
    expect(screen.queryByText(about.name)).toBeNull()
  })

  it('recalls earlier commands with the up and down arrow keys', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'about' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'projects' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(fireEvent.keyDown(input, { key: 'ArrowUp' })).toBe(false)
    expect(input).toHaveProperty('value', 'projects')
    expect(input).toHaveProperty('selectionStart', 'projects'.length)
    expect(input).toHaveProperty('selectionEnd', 'projects'.length)

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'about')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveProperty('value', 'about')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveProperty('value', 'projects')
    expect(fireEvent.keyDown(input, { key: 'ArrowDown' })).toBe(false)
    expect(input).toHaveProperty('value', '')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveProperty('value', '')

    expect(screen.getAllByText('help')).toHaveLength(1)
    expect(screen.getAllByText('about')).toHaveLength(1)
    expect(screen.getAllByText('projects')).toHaveLength(1)
  })

  it('replaces an unsubmitted draft and returns to an empty line', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'not submitted' } })
    fireEvent.keyDown(input, { key: 'ArrowUp' })

    expect(input).toHaveProperty('value', 'help')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveProperty('value', '')
    expect(screen.getByRole('log').textContent).not.toContain('not submitted')
  })

  it('runs a recalled command and skips empty or duplicate history entries', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveProperty('value', '')
    expect(screen.getAllByText('help')).toHaveLength(3)

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')
  })

  it('completes a command name when Tab is pressed', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'proj' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)

    expect(input).toHaveProperty('value', 'projects ')
    expect(input).toHaveProperty('selectionStart', 'projects '.length)
    expect(input).toHaveProperty('selectionEnd', 'projects '.length)
    expect(document.activeElement).toBe(input)
    expect(screen.getByRole('log').textContent).toBe('')

    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'projects ')
    expect(screen.getByRole('log').textContent).toBe('')
  })

  it('lists command names when Tab cannot extend the input', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', '')
    expect(document.activeElement).toBe(input)

    const log = screen.getByRole('log')
    for (const command of COMMANDS) {
      expect(log.textContent).toContain(command.name)
    }

    fireEvent.change(input, { target: { value: 'help extra' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'help extra')
    expect(log.textContent).not.toContain('help extra')
  })

  it('shows the current directory in the prompt', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const project = projects[0]

    expect(promptPaths()).toEqual([':~'])

    runCommand(input, 'cd projects')
    expect(promptPaths()).toEqual([':~', ':~/projects'])

    runCommand(input, 'pwd')
    expect(screen.getByText('~/projects')).toBeTruthy()
    expect(promptPaths()).toEqual([':~', ':~/projects', ':~/projects'])

    runCommand(input, 'ls')
    const log = screen.getByRole('log')
    for (const entry of projects) {
      expect(log.textContent).toContain(`${entry.name}.txt`)
    }
    expect(log.textContent).not.toContain('resume.txt')

    runCommand(input, `cat ${project.name}.txt`)
    expect(log.textContent).toContain(project.description)
    const link = screen.getByRole('link', { name: project.url })
    expect(link.getAttribute('href')).toBe(project.url)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')

    runCommand(input, 'cat ../about.txt')
    expect(log.textContent).toContain(about.name)

    runCommand(input, 'cd ..')
    expect(promptPaths().at(-1)).toBe(':~')
    expect(promptPaths().at(-2)).toBe(':~/projects')

    runCommand(input, 'cd about.txt')
    expect(screen.getByText('cd: about.txt: Not a directory')).toBeTruthy()
    expect(promptPaths().at(-1)).toBe(':~')

    runCommand(input, 'cd nope')
    expect(
      screen.getByText('cd: nope: No such file or directory'),
    ).toBeTruthy()
    expect(promptPaths().at(-1)).toBe(':~')
  })

  it('keeps the current directory when the log is cleared', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'cd projects')
    runCommand(input, 'clear')

    expect(screen.getByRole('log').textContent).toBe('')
    expect(promptPaths()).toEqual([':~/projects'])

    runCommand(input, 'pwd')
    expect(screen.getByText('~/projects')).toBeTruthy()
    expect(promptPaths()).toEqual([':~/projects', ':~/projects'])
  })

  it('completes a path argument when Tab is pressed', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const nested = projects.filter((project) => project.name.startsWith('c'))
    expect(nested).toHaveLength(1)

    fireEvent.change(input, { target: { value: 'cat ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'cat about.txt')
    expect(input).toHaveProperty('selectionStart', 'cat about.txt'.length)
    expect(input).toHaveProperty('selectionEnd', 'cat about.txt'.length)
    expect(screen.getByRole('log').textContent).toBe('')

    fireEvent.change(input, { target: { value: 'cd pro' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'cd projects/')
    expect(input).toHaveProperty('selectionStart', 'cd projects/'.length)

    fireEvent.change(input, { target: { value: 'cat projects/' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    const listed = screen.getByRole('log').textContent ?? ''
    for (const project of projects) {
      expect(listed).toContain(`${project.name}.txt`)
    }

    runCommand(input, 'cd projects')
    expect(promptPaths().at(-1)).toBe(':~/projects')

    fireEvent.change(input, { target: { value: 'cat c' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', `cat ${nested[0]?.name}.txt`)

    fireEvent.change(input, { target: { value: 'cd a' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'cd a')

    fireEvent.change(input, { target: { value: 'cat ../ab' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'cat ../about.txt')
  })

  it('completes cd and pwd when Tab is pressed', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'pw' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'pwd ')
    expect(input).toHaveProperty('selectionStart', 'pwd '.length)

    fireEvent.change(input, { target: { value: 'cd' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'cd ')
    expect(screen.getByRole('log').textContent).toBe('')
  })

  it('prints numbered history from earlier commands and keeps it after clear', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'history')
    expect(screen.getByRole('log').textContent).toBe('visitor@portfolio:~$history')

    runCommand(input, 'help')
    runCommand(input, 'about')
    runCommand(input, '')
    runCommand(input, 'history')

    const listed = screen.getByRole('log').textContent ?? ''
    expect(listed).toContain('    1  history')
    expect(listed).toContain('    2  help')
    expect(listed).toContain('    3  about')
    expect(listed).not.toContain('    4 ')
    expect(listed).toContain('Print previous commands')

    runCommand(input, 'clear')
    expect(screen.getByRole('log').textContent).toBe('')

    runCommand(input, 'history')
    const afterClear = screen.getByRole('log').textContent ?? ''
    expect(afterClear).toContain('    1  history')
    expect(afterClear).toContain('    2  help')
    expect(afterClear).toContain('    3  about')
    expect(afterClear).toContain('    4  history')
    expect(afterClear).toContain('    5  clear')
    expect(afterClear).not.toContain('Print previous commands')
    expect(afterClear).not.toContain(about.name)

    fireEvent.change(input, { target: { value: 'hist' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'history ')
  })

  it('prints the prompt user with whoami and arguments with echo', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const promptUser = screen.getByText('visitor@portfolio').textContent ?? ''

    runCommand(input, 'whoami')
    expect(screen.getByText('visitor').textContent).toBe(
      promptUser.slice(0, promptUser.indexOf('@')),
    )

    runCommand(input, 'echo hello world')
    expect(screen.getByText('hello world')).toBeTruthy()

    runCommand(input, 'echo')
    const outputs = [
      ...document.querySelectorAll('.terminal__line--output'),
    ].map((element) => element.textContent)
    expect(outputs).toEqual(['visitor', 'hello world', ''])

    runCommand(input, 'help')
    const log = screen.getByRole('log').textContent ?? ''
    expect(log).toContain('Print the current user')
    expect(log).toContain('Print the arguments')

    fireEvent.change(input, { target: { value: 'who' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'whoami ')

    fireEvent.change(input, { target: { value: 'ec' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'echo ')
  })

  it('prints a calendar and completes the command name', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'cal 2 2024')
    expect(outputTexts()).toEqual(calendarLines(2024, 2))

    runCommand(input, 'cal 2 2024 | head -n 3')
    expect(outputTexts().slice(-3)).toEqual(calendarLines(2024, 2).slice(0, 3))

    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent ?? '').toContain(
      'Print a monthly calendar',
    )

    fireEvent.change(input, { target: { value: 'cal' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'cal ')
  })

  it('prints the date and completes the command name', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const start = Date.now()
    runCommand(input, 'date -u +%Y-%m-%d')
    runCommand(input, 'date -u +%Y %m')
    const end = Date.now()

    function candidates(format: string): string[] {
      const values: string[] = []
      const from = Math.floor(start / 1000) * 1000
      const to = Math.floor(end / 1000) * 1000
      for (let time = from; time <= to; time += 1000) {
        const formatted = formatDate(new Date(time), format, true)
        if (formatted.ok) {
          values.push(formatted.text)
        }
      }
      return values
    }

    const shown = outputTexts()
    expect(candidates('%Y-%m-%d')).toContain(shown[0])
    expect(candidates('%Y %m')).toContain(shown[1])

    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent ?? '').toContain(
      'Print the current date and time',
    )

    fireEvent.change(input, { target: { value: 'da' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'date ')
  })

  it('leaves the draft alone while an IME composition is active', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'draft' } })
    fireEvent.keyDown(input, { key: 'ArrowUp', isComposing: true })

    expect(input).toHaveProperty('value', 'draft')
    expect(screen.getAllByText('help')).toHaveLength(1)
  })

  it('clears the scrollback with Ctrl+L and keeps the draft, directory, and history', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'cd projects')
    runCommand(input, 'about')
    expect(screen.getByText(about.name)).toBeTruthy()
    expect(promptPaths().at(-1)).toBe(':~/projects')

    fireEvent.change(input, { target: { value: 'ls ' } })
    expect(fireEvent.keyDown(input, { key: 'l', ctrlKey: true })).toBe(false)

    expect(screen.getByRole('log').textContent).toBe('')
    expect(screen.getByText('Welcome to the terminal portfolio.')).toBeTruthy()
    expect(input).toHaveProperty('value', 'ls ')
    expect(promptPaths()).toEqual([':~/projects'])
    expect(document.activeElement).toBe(input)

    runCommand(input, 'history')
    const listed = screen.getByRole('log').textContent ?? ''
    expect(listed).toContain('    1  cd projects')
    expect(listed).toContain('    2  about')
    expect(listed).not.toContain('    3 ')
    expect(listed).not.toContain('clear')
    expect(promptPaths().at(-1)).toBe(':~/projects')
  })

  it('cancels the current line with Ctrl+C without running or storing it', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'cd projects')
    fireEvent.change(input, { target: { value: 'about extra' } })
    expect(fireEvent.keyDown(input, { key: 'c', ctrlKey: true })).toBe(false)

    expect(screen.getByText('about extra^C')).toBeTruthy()
    expect(screen.queryByText(about.name)).toBeNull()
    expect(screen.queryByText(about.introduction)).toBeNull()
    expect(input).toHaveProperty('value', '')
    expect(promptPaths()).toEqual([':~', ':~/projects', ':~/projects'])
    expect(document.activeElement).toBe(input)

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'cd projects')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'cd projects')

    runCommand(input, 'history')
    const listed = screen.getByRole('log').textContent ?? ''
    expect(listed).toContain('    1  cd projects')
    expect(listed).not.toContain('    2 ')
    expect(listed).toContain('about extra^C')
    expect(listed).not.toContain('  about extra')
    expect(listed).not.toContain(about.name)

    runCommand(input, 'pwd')
    expect(screen.getByText('~/projects')).toBeTruthy()

    runCommand(input, 'history')
    const again = screen.getByRole('log').textContent ?? ''
    expect(again).toContain('    1  cd projects')
    expect(again).toContain('    2  history')
    expect(again).toContain('    3  pwd')
    expect(again).not.toContain('    4 ')
    expect(again).not.toContain('  about extra')
  })

  it('prints ^C for an empty line and abandons a recalled command', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    expect(fireEvent.keyDown(input, { key: 'c', ctrlKey: true })).toBe(false)
    expect(screen.getByText('^C')).toBeTruthy()
    expect(input).toHaveProperty('value', '')

    runCommand(input, 'help')
    runCommand(input, 'about')
    const introductions = screen.getAllByText(about.introduction)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'about')

    fireEvent.keyDown(input, { key: 'c', ctrlKey: true })
    expect(screen.getByText('about^C')).toBeTruthy()
    expect(screen.getAllByText(about.introduction)).toHaveLength(
      introductions.length,
    )
    expect(input).toHaveProperty('value', '')

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'about')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')
  })

  it('leaves copy and other modified shortcuts alone', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'about')
    fireEvent.change(input, { target: { value: 'keep me' } })

    expect(fireEvent.keyDown(input, { key: 'c', metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(input, { key: 'c', ctrlKey: true, shiftKey: true })).toBe(
      true,
    )
    expect(fireEvent.keyDown(input, { key: 'l', ctrlKey: true, altKey: true })).toBe(
      true,
    )
    expect(fireEvent.keyDown(input, { key: 'l' })).toBe(true)

    expect(input).toHaveProperty('value', 'keep me')
    expect(screen.getByText(about.name)).toBeTruthy()
    expect(screen.queryByText('keep me^C')).toBeNull()
    expect(screen.queryByText('^C')).toBeNull()
  })

  it('lists and switches themes, then keeps the choice after a reload', () => {
    localStorage.removeItem(THEME_STORAGE_KEY)
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    expect(document.documentElement.dataset.theme).toBe('green')

    fireEvent.change(input, { target: { value: 'th' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'theme ')

    fireEvent.change(input, { target: { value: 'theme a' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'theme amber ')
    expect(input).toHaveProperty('selectionStart', 'theme amber '.length)

    runCommand(input, 'theme')
    const listed = screen.getByRole('log').textContent ?? ''
    expect(listed).toContain('green  current')
    expect(listed).toContain('amber')
    expect(listed).toContain('mono')

    runCommand(input, 'theme amber')
    expect(screen.getByText('theme set to amber')).toBeTruthy()
    expect(document.documentElement.dataset.theme).toBe('amber')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('amber')

    runCommand(input, 'theme nope')
    expect(screen.getByText('theme: nope: No such theme')).toBeTruthy()
    expect(document.documentElement.dataset.theme).toBe('amber')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('amber')

    runCommand(input, 'clear')
    expect(screen.getByRole('log').textContent).toBe('')
    expect(document.documentElement.dataset.theme).toBe('amber')
    expect(promptPaths()).toEqual([':~'])

    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'List or switch color themes',
    )

    cleanup()
    render(<Terminal />)
    expect(document.documentElement.dataset.theme).toBe('amber')

    const again = screen.getByRole('textbox', { name: 'Command' })
    runCommand(again, 'theme')
    const restored = screen.getByRole('log').textContent ?? ''
    expect(restored).toContain('amber  current')
    expect(restored).not.toContain('green  current')
  })

  it('prints a summary card and completes neofetch', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'neo' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'neofetch ')

    runCommand(input, 'neofetch')
    const card = document.querySelector('.terminal__card')
    expect(card).toBeTruthy()
    const text = card?.textContent ?? ''
    expect(text).toContain(about.name)
    expect(text).toContain(about.introduction)
    expect(text).toContain(shellUser)
    expect(text).toContain(shellName)
    expect(text).toContain('green')
    expect(text).toContain(String(projects.length))
    for (const section of resume) {
      for (const line of section.lines) {
        expect(text).toContain(line)
      }
    }
    expect(text).not.toContain(about.focus)
    expect(card?.querySelector('.terminal__card-logo')?.textContent).toContain(
      shellUser,
    )

    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain('Print a summary card')

    runCommand(input, 'theme mono')
    runCommand(input, 'clear')
    runCommand(input, 'neofetch')
    const shown = document.querySelector('.terminal__card')
    expect(shown?.textContent).toContain('mono')
    expect(shown?.textContent).not.toContain('green')
    expect(document.documentElement.dataset.theme).toBe('mono')
  })

  it('prints a manual page and completes man', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'ma' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'man ')
    expect(input).toHaveProperty('selectionStart', 'man '.length)

    fireEvent.change(input, { target: { value: 'man l' } })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(input).toHaveProperty('value', 'man ls ')
    expect(input).toHaveProperty('selectionStart', 'man ls '.length)

    fireEvent.change(input, { target: { value: 'man h' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'man h')
    expect(screen.getByRole('log').textContent).toContain('help')
    expect(screen.getByRole('log').textContent).toContain('history')

    runCommand(input, 'man')
    expect(screen.getByText('man: what manual page do you want?')).toBeTruthy()

    runCommand(input, 'man nosuch')
    expect(screen.getByText('man: no manual entry for nosuch')).toBeTruthy()

    runCommand(input, 'man cd')
    const log = screen.getByRole('log').textContent ?? ''
    expect(log).toContain('cd — Change the current directory')
    expect(log).toContain('cd [path]')
    expect(log).toContain('With no path, return home.')
    expect(log).not.toContain('coming soon')

    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Show the manual for a command',
    )
  })

  it('re-runs the previous command with !! and stores the expansion', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'echo hello')
    runCommand(input, '!!')

    expect(commandTexts()).toEqual(['echo hello', '!!'])
    expect(outputTexts()).toEqual(['hello', 'echo hello', 'hello'])
    expect(input).toHaveProperty('value', '')

    runCommand(input, '  !!')
    expect(commandTexts()).toEqual(['echo hello', '!!', '  !!'])
    expect(outputTexts()).toEqual([
      'hello',
      'echo hello',
      'hello',
      'echo hello',
      'hello',
    ])

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([
      '    1  echo hello',
      '    2  echo hello',
      '    3  echo hello',
    ])
  })

  it('re-runs entry n with the same numbering history prints', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'echo one')
    runCommand(input, 'cd projects')
    runCommand(input, '!1')

    expect(commandTexts()).toEqual(['echo one', 'cd projects', '!1'])
    expect(outputTexts()).toEqual(['one', 'echo one', 'one'])
    expect(promptPaths().at(-1)).toBe(':~/projects')

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([
      '    1  echo one',
      '    2  cd projects',
      '    3  echo one',
    ])
  })

  it('applies side effects of an expanded command', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'theme mono')
    runCommand(input, '!!')

    expect(commandTexts()).toEqual(['theme mono', '!!'])
    expect(outputTexts()).toContain('theme mono')
    expect(screen.getAllByText('theme set to mono')).toHaveLength(2)
    expect(document.documentElement.dataset.theme).toBe('mono')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('mono')
  })

  it('prints event not found for !! when history is empty and stores nothing', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, '!!')

    expect(screen.getByText('!!')).toBeTruthy()
    expect(screen.getByText('!!: event not found')).toBeTruthy()
    expect(input).toHaveProperty('value', '')
    expect(promptPaths()).toEqual([':~', ':~'])

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([])

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual(['    1  history'])

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'history')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'history')
  })

  it('prints event not found for an out-of-range or non-numeric designator', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'cd projects')
    runCommand(input, 'echo stay')
    runCommand(input, '!5')
    runCommand(input, '!foo')
    runCommand(input, '!0')

    expect(screen.getByText('!5: event not found')).toBeTruthy()
    expect(screen.getByText('!foo: event not found')).toBeTruthy()
    expect(screen.getByText('!0: event not found')).toBeTruthy()
    expect(screen.queryByText('command not found: !5')).toBeNull()
    expect(screen.queryByText('command not found: !foo')).toBeNull()
    expect(promptPaths().at(-1)).toBe(':~/projects')

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([
      '    1  cd projects',
      '    2  echo stay',
    ])

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'history')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'echo stay')
  })

  it('returns to the newest command after a failed expansion while browsing', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'help')
    runCommand(input, 'about')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'about')

    fireEvent.change(input, { target: { value: '!nope' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByText('!nope: event not found')).toBeTruthy()
    expect(screen.getAllByText(about.introduction)).toHaveLength(1)
    expect(input).toHaveProperty('value', '')

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'about')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'help')

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual(['    1  help', '    2  about'])
  })

  it('does not expand a designator that is only an argument', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'echo !!')

    expect(commandTexts()).toEqual(['echo !!'])
    expect(outputTexts()).toEqual(['!!'])

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual(['    1  echo !!'])
  })

  it('recalls the expanded command and keeps history after clear', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'echo first')
    runCommand(input, 'echo second')
    runCommand(input, '!!')

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'echo second')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'echo second')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveProperty('value', 'echo first')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveProperty('value', 'echo second')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveProperty('value', 'echo second')
    expect(fireEvent.keyDown(input, { key: 'ArrowDown' })).toBe(false)
    expect(input).toHaveProperty('value', '')

    fireEvent.change(input, { target: { value: 'ec' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'echo ')

    fireEvent.change(input, { target: { value: 'not stored' } })
    expect(fireEvent.keyDown(input, { key: 'c', ctrlKey: true })).toBe(false)
    expect(screen.getByText('not stored^C')).toBeTruthy()
    expect(input).toHaveProperty('value', '')

    runCommand(input, 'clear')
    expect(screen.getByRole('log').textContent).toBe('')

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([
      '    1  echo first',
      '    2  echo second',
      '    3  echo second',
      '    4  clear',
    ])
    expect(numberedHistory().join('\n')).not.toContain('!!')
    expect(numberedHistory().join('\n')).not.toContain('not stored')
  })

  it('clears the screen when !! expands to clear and keeps that history', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'echo stay')
    runCommand(input, 'clear')
    expect(screen.getByRole('log').textContent).toBe('')

    runCommand(input, '!!')
    expect(screen.getByRole('log').textContent).toBe('')
    expect(input).toHaveProperty('value', '')

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([
      '    1  echo stay',
      '    2  clear',
      '    3  clear',
    ])
  })

  it('stores a pipeline as one history entry and re-runs the full line', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'ls | wc -l')
    expect(commandTexts()).toEqual(['ls | wc -l'])
    expect(outputTexts()).toEqual(['3'])

    runCommand(input, '!!')
    expect(commandTexts()).toEqual(['ls | wc -l', '!!'])
    expect(outputTexts()).toEqual(['3', 'ls | wc -l', '3'])

    runCommand(input, 'history')
    expect(numberedHistory()).toEqual([
      '    1  ls | wc -l',
      '    2  ls | wc -l',
    ])
  })

  it('leaves the draft alone when Ctrl+C or Ctrl+L arrives during composition', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    runCommand(input, 'about')
    fireEvent.change(input, { target: { value: 'draft' } })
    fireEvent.keyDown(input, { key: 'l', ctrlKey: true, isComposing: true })
    fireEvent.keyDown(input, { key: 'c', ctrlKey: true, isComposing: true })

    expect(input).toHaveProperty('value', 'draft')
    expect(screen.getByText(about.name)).toBeTruthy()
    expect(screen.queryByText('draft^C')).toBeNull()
  })

  it('keeps the newest lines in view after a command and after clear', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const pane = scrollPane()
    const prompt = document.querySelector(
      '.terminal__prompt:not(.terminal__prompt--logged)',
    )
    const terminal = document.querySelector('.terminal')

    expect(getComputedStyle(pane).overflowY).toBe('auto')
    expect(getComputedStyle(prompt!).position).toBe('sticky')
    expect(getComputedStyle(terminal!).display).toBe('flex')
    expect(getComputedStyle(terminal!).maxHeight).toBe('100%')
    expect(pane.scrollTop).toBe(0)

    Object.defineProperty(pane, 'scrollHeight', {
      configurable: true,
      get: () => 1800,
    })

    runCommand(input, 'help')
    expect(outputTexts().length).toBeGreaterThan(10)
    expect(pane.scrollTop).toBe(1800)
    expect(screen.getByRole('textbox', { name: 'Command' })).toBeTruthy()

    runCommand(input, 'clear')
    expect(screen.getByRole('log').textContent).toBe('')
    expect(pane.scrollTop).toBe(0)
    expect(screen.getByText('Welcome to the terminal portfolio.')).toBeTruthy()

    runCommand(input, 'tree')
    expect(outputTexts().length).toBeGreaterThan(5)
    expect(pane.scrollTop).toBe(1800)

    fireEvent.change(input, { target: { value: 'ls ' } })
    fireEvent.keyDown(input, { key: 'l', ctrlKey: true })
    expect(screen.getByRole('log').textContent).toBe('')
    expect(input).toHaveProperty('value', 'ls ')
    expect(pane.scrollTop).toBe(0)
  })

  it('numbers lines with nl and keeps a URL in the line clickable', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'nl' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'nl ')

    runCommand(input, 'nl about.txt')
    const log = screen.getByRole('log').textContent ?? ''
    expect(log).toContain(`     1\t${about.name}`)
    expect(log).toContain(`     2\t${about.introduction}`)
    expect(log).toContain(`     3\t${about.focus}`)

    const project = projects.find((entry) => entry.name === 'terminal-portfolio')
    expect(project).toBeTruthy()
    runCommand(input, 'nl projects/terminal-portfolio.txt')
    const link = screen.getByRole('link', { name: project?.url })
    expect(link.getAttribute('href')).toBe(project?.url)
    expect(link.closest('p')?.textContent?.startsWith('     2\t')).toBe(true)

    runCommand(input, 'nl')
    expect(screen.getByText('nl: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Number the lines of a file',
    )
  })

  it('reverses each line with rev and restores a URL after a second rev', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'rev' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'rev ')

    runCommand(input, 'echo hello | rev')
    expect(screen.getByText('olleh')).toBeTruthy()

    runCommand(input, 'rev about.txt')
    expect(screen.getByRole('log').textContent).toContain(
      [...about.name].reverse().join(''),
    )

    const project = projects.find((entry) => entry.name === 'terminal-portfolio')
    expect(project).toBeTruthy()
    runCommand(input, 'cat projects/terminal-portfolio.txt | rev | rev')
    const link = screen.getByRole('link', { name: project?.url })
    expect(link.getAttribute('href')).toBe(project?.url)
    expect(link.getAttribute('target')).toBe('_blank')

    runCommand(input, 'rev')
    expect(screen.getByText('rev: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Reverse the characters in each line',
    )
  })

  it('reverses line order with tac and leaves each line intact', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'tac' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'tac ')

    runCommand(input, 'echo hello | tac')
    expect(screen.getByText('hello')).toBeTruthy()

    runCommand(input, 'tac about.txt')
    const log = screen.getByRole('log').textContent ?? ''
    const focusAt = log.lastIndexOf(about.focus)
    const nameAt = log.lastIndexOf(about.name)
    expect(focusAt).toBeGreaterThanOrEqual(0)
    expect(nameAt).toBeGreaterThan(focusAt)

    const project = projects.find((entry) => entry.name === 'terminal-portfolio')
    expect(project).toBeTruthy()
    runCommand(input, 'tac projects/terminal-portfolio.txt')
    const link = screen.getByRole('link', { name: project?.url })
    expect(link.getAttribute('href')).toBe(project?.url)
    expect(link.getAttribute('target')).toBe('_blank')

    runCommand(input, 'tac')
    expect(screen.getByText('tac: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Reverse the order of the lines',
    )
  })

  it('selects characters and fields with cut', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'cu' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'cut ')

    fireEvent.change(input, { target: { value: 'cut -c 1 ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'cut -c 1 about.txt')

    runCommand(input, 'echo hello | cut -c 2,4')
    expect(screen.getByText('el')).toBeTruthy()

    runCommand(input, 'echo a:b:c | cut -d: -f 1,3')
    expect(screen.getByText('a:c')).toBeTruthy()

    runCommand(input, 'echo hello | cut -d: -f 2')
    expect(screen.getByText('hello')).toBeTruthy()

    runCommand(input, 'cut -c 1 about.txt')
    expect(screen.getByText(about.name.slice(0, 1))).toBeTruthy()
    expect(screen.getByText(about.introduction.slice(0, 1))).toBeTruthy()
    expect(screen.getByText(about.focus.slice(0, 1))).toBeTruthy()

    const project = projects.find((entry) => entry.name === 'terminal-portfolio')
    expect(project).toBeTruthy()
    runCommand(input, 'cat projects/terminal-portfolio.txt | cut -c 1-')
    const link = screen.getByRole('link', { name: project?.url })
    expect(link.getAttribute('href')).toBe(project?.url)
    expect(link.getAttribute('target')).toBe('_blank')

    runCommand(input, 'cut -c 1 projects')
    expect(screen.getByText('cut: projects: Is a directory')).toBeTruthy()
    runCommand(input, 'cut')
    expect(
      screen.getByText('cut: you must specify a list of characters or fields'),
    ).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Select characters or fields from each line',
    )
  })

  it('translates, deletes, and squeezes characters with tr', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'tr' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'tr')

    fireEvent.change(input, { target: { value: 'tre' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'tree ')

    runCommand(input, 'echo hello | tr a-z A-Z')
    expect(screen.getByText('HELLO')).toBeTruthy()

    runCommand(input, 'echo hello | tr -d l')
    expect(screen.getByText('heo')).toBeTruthy()

    runCommand(input, 'echo hello | tr -s l')
    expect(screen.getByText('helo')).toBeTruthy()

    runCommand(input, 'cat about.txt | tr a-z A-Z')
    expect(screen.getByText(about.name.toUpperCase())).toBeTruthy()

    runCommand(input, 'tr a-z A-Z')
    expect(screen.getByText('tr: missing input')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Translate or delete characters',
    )
  })

  it('prints a sequence and completes the command name', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'seq' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'seq ')

    runCommand(input, 'seq 5')
    expect(outputTexts().slice(-5)).toEqual(['1', '2', '3', '4', '5'])

    runCommand(input, 'seq 1 5 | tac')
    expect(outputTexts().slice(-5)).toEqual(['5', '4', '3', '2', '1'])

    runCommand(input, 'seq -s , 1 5')
    expect(screen.getByText('1,2,3,4,5')).toBeTruthy()

    runCommand(input, 'seq')
    expect(screen.getByText('seq: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Print a sequence of numbers',
    )
  })

  it('wraps lines with fold and completes the command and path', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'fo' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'fold ')

    fireEvent.change(input, { target: { value: 'fold ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'fold about.txt')

    runCommand(input, 'echo hello world foo | fold -w 10 -s')
    expect(outputTexts().slice(-2)).toEqual(['hello ', 'world foo'])

    runCommand(input, 'echo hello world foo | fold -w 10')
    expect(outputTexts().slice(-2)).toEqual(['hello worl', 'd foo'])

    runCommand(input, 'fold about.txt')
    expect(screen.getByText(about.name)).toBeTruthy()
    expect(
      screen.getByText(
        'Toronto-based Computer Science student at Toronto Metropolitan University (TMU),',
      ),
    ).toBeTruthy()

    runCommand(input, 'fold projects')
    expect(screen.getByText('fold: projects: Is a directory')).toBeTruthy()
    runCommand(input, 'fold')
    expect(screen.getByText('fold: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Wrap lines to a maximum width',
    )
  })

  it('merges lines with paste and completes the command and path', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'pas' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'paste ')

    fireEvent.change(input, { target: { value: 'paste ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'paste about.txt')

    runCommand(input, 'seq 1 3 | paste -s -d ,')
    expect(screen.getByText('1,2,3')).toBeTruthy()

    runCommand(input, 'paste about.txt about.txt')
    expect(screen.getByRole('log').textContent).toContain(
      `${about.name}\t${about.name}`,
    )

    runCommand(input, 'paste about.txt')
    expect(screen.getByText(about.name)).toBeTruthy()

    runCommand(input, 'paste projects')
    expect(screen.getByText('paste: projects: Is a directory')).toBeTruthy()
    runCommand(input, 'paste')
    expect(screen.getByText('paste: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain('Merge lines of files')
  })

  it('compares files with diff and completes the command and path', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'dif' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'diff ')

    fireEvent.change(input, { target: { value: 'diff ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'diff about.txt')

    runCommand(input, 'diff about.txt about.txt')
    expect(screen.getByRole('log').textContent).toContain(
      'diff about.txt about.txt',
    )

    runCommand(input, 'diff -q about.txt resume.txt')
    expect(
      screen.getByText('Files about.txt and resume.txt differ'),
    ).toBeTruthy()

    runCommand(input, 'diff about.txt resume.txt')
    expect(screen.getByText('1,3c1,7')).toBeTruthy()

    runCommand(input, 'diff projects about.txt')
    expect(screen.getByText('diff: projects: Is a directory')).toBeTruthy()
    runCommand(input, 'diff')
    expect(screen.getByText('diff: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Compare two files line by line',
    )
  })

  it('compares sorted files with comm and completes the command and path', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'com' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'comm ')

    fireEvent.change(input, { target: { value: 'comm ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'comm about.txt')

    runCommand(input, 'comm about.txt about.txt')
    expect(screen.getByRole('log').textContent).toContain(
      'comm about.txt about.txt',
    )
    expect(outputTexts()).toContain(`\t\t${about.name}`)

    runCommand(input, 'comm -12 about.txt about.txt')
    expect(outputTexts()).toContain(about.name)

    runCommand(input, 'comm projects about.txt')
    expect(screen.getByText('comm: projects: Is a directory')).toBeTruthy()
    runCommand(input, 'comm')
    expect(screen.getByText('comm: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Compare two sorted files line by line',
    )
  })

  it('shows file metadata with stat and completes the command and path', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'sta' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'stat ')

    fireEvent.change(input, { target: { value: 'stat ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'stat about.txt')

    runCommand(input, 'stat about.txt')
    expect(screen.getByRole('log').textContent).toContain('stat about.txt')
    expect(outputTexts()).toContain('Type: regular file')
    expect(outputTexts()).toContain('Access: r--r--r--')

    runCommand(input, 'stat projects')
    expect(outputTexts()).toContain('Type: directory')
    expect(outputTexts()).toContain('Access: r-xr-xr-x')

    runCommand(input, 'stat -t about.txt')
    expect(outputTexts().some((line) => line.startsWith('about.txt regular file'))).toBe(
      true,
    )

    runCommand(input, 'stat nope')
    expect(screen.getByText('stat: nope: No such file or directory')).toBeTruthy()
    runCommand(input, 'stat')
    expect(screen.getByText('stat: missing operand')).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Show file or directory metadata',
    )
  })

  it('shows file and directory sizes with du and completes the command and path', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'du' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'du ')

    fireEvent.change(input, { target: { value: 'du ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'du about.txt')

    runCommand(input, 'du about.txt')
    expect(screen.getByRole('log').textContent).toContain('du about.txt')
    expect(outputTexts().some((line) => /^\d+\tabout\.txt$/.test(line))).toBe(
      true,
    )

    runCommand(input, 'du -s projects')
    expect(outputTexts().some((line) => /^\d+\tprojects$/.test(line))).toBe(
      true,
    )

    runCommand(input, 'du nope')
    expect(screen.getByText('du: nope: No such file or directory')).toBeTruthy()
    runCommand(input, 'du -x')
    expect(screen.getByText("du: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Show file and directory sizes',
    )
  })

  it('prints path components with basename and dirname and completes the names and paths', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'base' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'basename ')

    fireEvent.change(input, { target: { value: 'basename ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'basename about.txt')

    fireEvent.change(input, { target: { value: 'dir' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'dirname ')

    fireEvent.change(input, { target: { value: 'dirname pro' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'dirname projects/')

    runCommand(input, 'basename projects/code-racer.txt')
    expect(screen.getByText('code-racer.txt')).toBeTruthy()

    runCommand(input, 'basename include/stdio.h .h')
    expect(screen.getByText('stdio')).toBeTruthy()

    runCommand(input, 'dirname projects/code-racer.txt')
    expect(screen.getByText('projects')).toBeTruthy()

    runCommand(input, 'dirname about.txt')
    expect(outputTexts()).toContain('.')

    runCommand(input, 'basename')
    expect(screen.getByText('basename: missing operand')).toBeTruthy()
    runCommand(input, 'dirname -x /a')
    expect(screen.getByText("dirname: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Print the last component of a path',
    )
    expect(screen.getByRole('log').textContent).toContain(
      'Print the directory part of a path',
    )
  })

  it('prints resolved absolute paths with realpath and completes the name and paths', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'real' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'realpath ')

    fireEvent.change(input, { target: { value: 'realpath ab' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'realpath about.txt')

    fireEvent.change(input, { target: { value: 'realpath pro' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'realpath projects/')

    runCommand(input, 'realpath about.txt')
    expect(screen.getByText('/about.txt')).toBeTruthy()

    runCommand(input, 'realpath projects/code-racer.txt')
    expect(screen.getByText('/projects/code-racer.txt')).toBeTruthy()

    runCommand(input, 'cd projects')
    runCommand(input, 'realpath .')
    expect(screen.getByText('/projects')).toBeTruthy()

    runCommand(input, 'realpath -m missing/path.txt')
    expect(screen.getByText('/projects/missing/path.txt')).toBeTruthy()

    runCommand(input, 'realpath')
    expect(screen.getByText('realpath: missing operand')).toBeTruthy()
    runCommand(input, 'realpath nope')
    expect(
      screen.getByText('realpath: nope: No such file or directory'),
    ).toBeTruthy()
    runCommand(input, 'realpath -x about.txt')
    expect(screen.getByText("realpath: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Print the resolved absolute path',
    )
  })

  it('locates commands with which and type and completes the names', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'whi' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'which ')

    fireEvent.change(input, { target: { value: 'which hel' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'which help ')

    fireEvent.change(input, { target: { value: 'ty' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'type ')

    fireEvent.change(input, { target: { value: 'type pw' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'type pwd ')

    runCommand(input, 'which pwd')
    expect(outputTexts()).toContain('pwd')

    runCommand(input, 'type help')
    expect(screen.getByText('help is a shell command')).toBeTruthy()

    runCommand(input, 'type -t pwd')
    expect(outputTexts()).toContain('command')

    runCommand(input, 'which')
    expect(screen.getByText('which: missing operand')).toBeTruthy()
    runCommand(input, 'which nosuch')
    expect(screen.getByText('which: nosuch: not found')).toBeTruthy()
    runCommand(input, 'type -x help')
    expect(screen.getByText("type: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Locate a command name',
    )
    expect(screen.getByRole('log').textContent).toContain(
      'Show how a name is interpreted',
    )
  })

  it('prints user and group identity and completes the name', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const promptUser = screen.getByText('visitor@portfolio').textContent ?? ''

    fireEvent.change(input, { target: { value: 'i' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'id ')

    runCommand(input, 'id')
    expect(outputTexts().at(-1)).toBe(
      'uid=1000(visitor) gid=1000(visitor) groups=1000(visitor)',
    )

    runCommand(input, 'id -un')
    expect(outputTexts().at(-1)).toBe(
      promptUser.slice(0, promptUser.indexOf('@')),
    )

    runCommand(input, 'id nosuch')
    expect(screen.getByText("id: 'nosuch': no such user")).toBeTruthy()
    runCommand(input, 'id -x')
    expect(screen.getByText("id: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Print user and group identity',
    )
  })

  it('prints the host name and system information and completes the names', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })
    const promptHost = screen.getByText('visitor@portfolio').textContent ?? ''

    fireEvent.change(input, { target: { value: 'host' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'hostname ')

    fireEvent.change(input, { target: { value: 'una' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'uname ')

    runCommand(input, 'hostname')
    expect(outputTexts().at(-1)).toBe(
      promptHost.slice(promptHost.indexOf('@') + 1),
    )

    runCommand(input, 'uname')
    expect(outputTexts().at(-1)).toBe('portfolio')

    runCommand(input, 'uname -a')
    expect(outputTexts().at(-1)).toBe(
      'portfolio portfolio 0.0.0 #1 browser portfolio',
    )

    runCommand(input, 'hostname extra')
    expect(screen.getByText("hostname: extra operand 'extra'")).toBeTruthy()
    runCommand(input, 'uname -x')
    expect(screen.getByText("uname: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain('Print the host name')
    expect(screen.getByRole('log').textContent).toContain(
      'Print system information',
    )
  })

  it('prints session uptime and completes the name', () => {
    render(<Terminal />)
    const input = screen.getByRole('textbox', { name: 'Command' })

    fireEvent.change(input, { target: { value: 'upt' } })
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveProperty('value', 'uptime ')

    runCommand(input, 'uptime')
    expect(outputTexts().at(-1)).toMatch(
      /^\d{2}:\d{2}:\d{2} up .+, 1 user, load average: 0\.00, 0\.00, 0\.00$/,
    )

    runCommand(input, 'uptime -p')
    expect(outputTexts().at(-1)).toMatch(/^up /)

    runCommand(input, 'uptime -s')
    expect(outputTexts().at(-1)).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/,
    )

    runCommand(input, 'uptime extra')
    expect(screen.getByText("uptime: extra operand 'extra'")).toBeTruthy()
    runCommand(input, 'uptime -x')
    expect(screen.getByText("uptime: invalid option -- 'x'")).toBeTruthy()
    runCommand(input, 'help')
    expect(screen.getByRole('log').textContent).toContain(
      'Print how long the session has been running',
    )
  })
})
