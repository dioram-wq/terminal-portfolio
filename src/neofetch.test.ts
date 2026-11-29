import { describe, expect, it } from 'vitest'
import { about, projects, resume } from './content.ts'
import { neofetchCard } from './neofetch.ts'
import { shellName, shellUser } from './runLine.ts'

function sectionLines(heading: string): readonly string[] {
  return resume.find((section) => section.heading === heading)?.lines ?? []
}

function labeled(lines: readonly string[], key: string): string | undefined {
  return lines.find((line) => line.startsWith(`${key}:`))
}

function valueColumn(line: string): number {
  const colon = line.indexOf(':')
  const spaces = /^ */.exec(line.slice(colon + 1))
  return colon + 1 + (spaces?.[0].length ?? 0)
}

describe('neofetchCard', () => {
  it('prints a compact ASCII logo and facts from local content', () => {
    const card = neofetchCard('green', shellUser, shellName)
    const education = sectionLines('Education')
    const skills = sectionLines('Skills')

    expect(shellUser).toBe('visitor')
    expect(shellName).toBe('portfolio')
    expect(card.logo).toEqual([
      ' .--------.',
      ' | >_     |',
      ' | visitor|',
      " '--------'",
    ])
    expect(new Set(card.logo.map((line) => line.length)).size).toBe(1)
    expect(card.logo.every((line) => line.length <= 16)).toBe(true)
    expect(card.logo.every((line) => /^[\x20-\x7E]+$/.test(line))).toBe(true)

    expect(
      card.info
        .filter((line) => !line.startsWith('  '))
        .map((line) => line.slice(0, line.indexOf(':'))),
    ).toEqual([
      'user',
      'shell',
      'theme',
      'name',
      'intro',
      'education',
      'skills',
      'projects',
    ])

    expect(labeled(card.info, 'user')).toContain(shellUser)
    expect(labeled(card.info, 'shell')).toContain(shellName)
    expect(labeled(card.info, 'theme')).toContain('green')
    expect(labeled(card.info, 'name')?.endsWith(about.name)).toBe(true)
    expect(labeled(card.info, 'intro')?.endsWith(about.introduction)).toBe(true)
    expect(labeled(card.info, 'projects')?.trim().endsWith(String(projects.length))).toBe(true)

    const educationAt = card.info.findIndex((line) => line.startsWith('education:'))
    expect(education.length).toBeGreaterThan(1)
    expect(card.info[educationAt]?.endsWith(education[0] ?? '')).toBe(true)
    expect(card.info.slice(educationAt + 1, educationAt + education.length)).toEqual(
      education.slice(1).map((line) => `  ${line}`),
    )

    const skillsAt = card.info.findIndex((line) => line.startsWith('skills:'))
    expect(skills.length).toBeGreaterThan(1)
    expect(card.info[skillsAt]?.endsWith(skills[0] ?? '')).toBe(true)
    expect(card.info.slice(skillsAt + 1, skillsAt + skills.length)).toEqual(
      skills.slice(1).map((line) => `  ${line}`),
    )

    const columns = card.info
      .filter((line) => !line.startsWith('  '))
      .map((line) => valueColumn(line))
    expect(new Set(columns).size).toBe(1)
  })

  it('prints the current theme name and leaves the other facts in place', () => {
    const green = neofetchCard('green', shellUser, shellName)
    const amber = neofetchCard('amber', shellUser, shellName)
    const mono = neofetchCard('mono', shellUser, shellName)

    expect(labeled(green.info, 'theme')).toContain('green')
    expect(labeled(amber.info, 'theme')).toContain('amber')
    expect(labeled(mono.info, 'theme')).toContain('mono')
    expect(labeled(amber.info, 'theme')).not.toContain('green')
    expect(labeled(mono.info, 'theme')).not.toContain('amber')

    const rest = (lines: readonly string[]) =>
      lines.filter((line) => !line.startsWith('theme:'))
    expect(rest(amber.info)).toEqual(rest(green.info))
    expect(rest(mono.info)).toEqual(rest(green.info))
    expect(amber.logo).toEqual(green.logo)
    expect(mono.logo).toEqual(green.logo)
  })

  it('wraps on a phone because lines break on spaces', () => {
    const card = neofetchCard('green', shellUser, shellName)

    for (const line of card.logo) {
      expect(line.length).toBeLessThanOrEqual(16)
    }

    for (const line of card.info) {
      expect(line).not.toMatch(/\S{24,}/)
      if (line.startsWith('  ')) {
        expect(line.slice(2)).not.toMatch(/^\s/)
      }
    }
  })

  it('does not invent personal facts or list project details', () => {
    const card = neofetchCard('green', shellUser, shellName)
    const text = [...card.logo, ...card.info].join('\n')

    expect(text).not.toContain(about.focus)
    expect(text).not.toMatch(/\b(?:Experience|GPA|LinkedIn|phone|email|age)\b/i)
    expect(text).not.toMatch(/Best Buy|Geek Squad|hardware/i)
    expect(text).not.toMatch(/\b(?:19|20)\d{2}\b/)
    expect(text).not.toContain('coming soon')

    for (const project of projects) {
      expect(text).not.toContain(project.url)
      expect(text).not.toContain(project.description)
      expect(text).not.toContain(project.name)
    }
  })
})
