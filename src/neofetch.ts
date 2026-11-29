import { about, projects, resume } from './content.ts'
import type { ThemeName } from './theme.ts'

export type SummaryCard = {
  logo: readonly string[]
  info: readonly string[]
}

// Inner width of the ASCII terminal. The shell user is clipped to fit the box.
const LOGO_WIDTH = 8

function logoLines(user: string): string[] {
  const shown = user.slice(0, LOGO_WIDTH - 1)
  return [
    ` .${'-'.repeat(LOGO_WIDTH)}.`,
    ` | >_${' '.repeat(LOGO_WIDTH - 3)}|`,
    ` | ${shown.padEnd(LOGO_WIDTH - 1)}|`,
    ` '${'-'.repeat(LOGO_WIDTH)}'`,
  ]
}

function sectionLines(heading: string): readonly string[] {
  return resume.find((section) => section.heading === heading)?.lines ?? []
}

function infoLines(theme: ThemeName, user: string, shell: string): string[] {
  const facts: { key: string; values: readonly string[] }[] = [
    { key: 'user', values: [user] },
    { key: 'shell', values: [shell] },
    { key: 'theme', values: [theme] },
    { key: 'name', values: [about.name] },
    { key: 'intro', values: [about.introduction] },
    { key: 'education', values: sectionLines('Education') },
    { key: 'skills', values: sectionLines('Skills') },
    { key: 'projects', values: [String(projects.length)] },
  ]

  const labelWidth = facts.reduce(
    (longest, fact) => Math.max(longest, fact.key.length + 1),
    0,
  )

  return facts.flatMap((fact) => {
    const values = fact.values.length > 0 ? fact.values : ['']
    return values.map((value, index) =>
      index === 0
        ? `${`${fact.key}:`.padEnd(labelWidth)} ${value}`
        : `  ${value}`,
    )
  })
}

export function neofetchCard(
  theme: ThemeName,
  user: string,
  shell: string,
): SummaryCard {
  return {
    logo: logoLines(user),
    info: infoLines(theme, user, shell),
  }
}
