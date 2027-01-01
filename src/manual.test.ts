import { describe, expect, it } from 'vitest'
import { COMMANDS, KNOWN_COMMANDS } from './commandParser.ts'
import { manCommand, manualPage } from './manual.ts'

describe('manCommand', () => {
  it('prints a name, a synopsis, and a short description', () => {
    expect(manCommand(['cd'])).toEqual([
      'NAME',
      '    cd — Change the current directory',
      '',
      'SYNOPSIS',
      '    cd [path]',
      '',
      'DESCRIPTION',
      '    Change the current directory. With no path, return home.',
      '    A file or a missing path prints a shell error and leaves the directory unchanged.',
    ])

    expect(manCommand(['theme'])).toEqual([
      'NAME',
      '    theme — List or switch color themes',
      '',
      'SYNOPSIS',
      '    theme [green|amber|mono]',
      '',
      'DESCRIPTION',
      '    List the color themes and mark the current one, or switch to a named theme.',
      '    An unknown name prints a shell error. A switch is remembered after a reload.',
    ])

    expect(manCommand(['echo'])).toContain('    echo [text...]')
    expect(manCommand(['cat'])).toContain('    cat file...')
    expect(manCommand(['ls'])).toContain('    ls [-l] [path...]')
    expect(manCommand(['sort'])).toContain('    sort [-ru] file...')
    expect(manCommand(['uniq'])).toContain('    uniq [-c] file')
    expect(manCommand(['nl'])).toContain('    nl [file...]')
    expect(manCommand(['rev'])).toContain('    rev [file...]')
    expect(manCommand(['tac'])).toContain('    tac [file...]')
    expect(manCommand(['cut'])).toContain(
      '    cut {-c LIST | -f LIST} [-d DELIM] [-s] [file...]',
    )
    expect(manCommand(['tr'])).toContain('    tr [-d|-s] SET1 [SET2]')
    expect(manCommand(['seq'])).toContain(
      '    seq [-w] [-s SEP] [FIRST [INCREMENT]] LAST',
    )
    expect(manCommand(['fold'])).toContain('    fold [-s] [-w WIDTH] [file...]')
    expect(manCommand(['paste'])).toContain(
      '    paste [-s] [-d DELIM] [file...]',
    )
    expect(manCommand(['diff'])).toContain('    diff [-uqi] FILE1 FILE2')
    expect(manCommand(['comm'])).toContain('    comm [-123i] FILE1 FILE2')
    expect(manCommand(['stat'])).toContain('    stat [-t] path...')
    expect(manCommand(['du'])).toContain('    du [-acs] [path...]')
    expect(manCommand(['basename'])).toContain(
      '    basename [-a] [-s SUFFIX] NAME...',
    )
    expect(manCommand(['dirname'])).toContain('    dirname NAME...')
    expect(manCommand(['realpath'])).toContain('    realpath [-m] path...')
    expect(manCommand(['which'])).toContain('    which name...')
    expect(manCommand(['type'])).toContain('    type [-t] name...')
    expect(manCommand(['id'])).toContain('    id [-ugnG] [user]')
    expect(manCommand(['hostname'])).toContain('    hostname')
    expect(manCommand(['uname'])).toContain('    uname [-asnrvmo]')
    expect(manCommand(['date'])).toContain('    date [-u] [+format]')
    expect(manCommand(['uptime'])).toContain('    uptime [-ps]')
    expect(manCommand(['cal'])).toContain('    cal [month year]')
    expect(manCommand(['man'])).toContain(
      '    man — Show the manual for a command',
    )
    expect(manCommand(['man'])).toContain('    man command')
  })

  it('asks which page to show when no command is given', () => {
    expect(manCommand([])).toEqual(['man: what manual page do you want?'])
  })

  it('reports an unknown page and too many arguments', () => {
    expect(manCommand(['nosuch'])).toEqual(['man: no manual entry for nosuch'])
    expect(manCommand(['Help'])).toEqual(['man: no manual entry for Help'])
    expect(manCommand(['ls', 'cat'])).toEqual(['man: too many arguments'])
    expect(manualPage('nosuch')).toBeNull()
  })

  it('has a manual page for every command help lists', () => {
    expect(COMMANDS.map((command) => command.name)).toEqual([...KNOWN_COMMANDS])

    for (const command of COMMANDS) {
      const page = manualPage(command.name)
      expect(page).not.toBeNull()
      expect(page?.name).toBe(command.name)
      expect(page?.summary).toBe(command.description)
      expect(page?.synopsis.length).toBeGreaterThan(0)
      expect(page?.description.length).toBeGreaterThanOrEqual(1)
      expect(page?.description.length).toBeLessThanOrEqual(2)
      expect(page?.description.every((line) => line.trim() !== '')).toBe(true)

      const lines = manCommand([command.name])
      expect(lines[0]).toBe('NAME')
      expect(lines).toContain(`    ${command.name} — ${command.description}`)
      expect(lines).toContain('SYNOPSIS')
      expect(lines).toContain(`    ${page?.synopsis}`)
      expect(lines).toContain('DESCRIPTION')
      for (const line of page?.description ?? []) {
        expect(lines).toContain(`    ${line}`)
      }
      const body = lines.slice(lines.indexOf('DESCRIPTION') + 1)
      expect(body).toHaveLength(page?.description.length ?? 0)
      expect(lines.join('\n')).not.toContain('coming soon')
      expect(lines.join('\n')).not.toMatch(/^man:/m)
    }
  })
})
