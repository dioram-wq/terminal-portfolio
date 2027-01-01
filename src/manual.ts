import { COMMANDS } from './commandParser.ts'

type CommandName = (typeof COMMANDS)[number]['name']

type PageBody = {
  synopsis: string
  description: readonly [string] | readonly [string, string]
}

export type ManualPage = {
  name: string
  summary: string
  synopsis: string
  description: readonly string[]
}

// Synopsis and description live here. The NAME line reuses COMMANDS, so it
// stays the same text help prints.
const PAGES = {
  help: {
    synopsis: 'help',
    description: [
      'List every command with a one-line description.',
      'A pipe (|) feeds printed lines to the next command. An error stops the pipeline, and an empty stage is a syntax error.',
    ],
  },
  clear: {
    synopsis: 'clear',
    description: [
      'Empty the scrollback log.',
      'Command history and the current directory stay in place.',
    ],
  },
  about: {
    synopsis: 'about',
    description: ['Print the name, introduction, and focus.'],
  },
  projects: {
    synopsis: 'projects',
    description: [
      'List each selected project with a one-line description and a GitHub link.',
    ],
  },
  resume: {
    synopsis: 'resume',
    description: ['Print education and a short skills list.'],
  },
  ls: {
    synopsis: 'ls [-l] [path...]',
    description: [
      'List directory contents. -l prints one entry per line: a type marker (d or -), the size, and the name.',
      'A file size is the character count wc -c prints. A directory size is its entry count. Paths resolve from the current directory. A missing path or an unknown flag prints a shell error.',
    ],
  },
  cat: {
    synopsis: 'cat file...',
    description: [
      'Print a file from the read-only virtual filesystem.',
      'A missing file or a directory prints a shell error.',
    ],
  },
  head: {
    synopsis: 'head [-n lines] file...',
    description: [
      'Print the first lines of each file. The default count is 10, and -n sets it.',
      'More than one file adds a header. A missing path, a directory, or a bad count prints a shell error. With no file, read piped input.',
    ],
  },
  tail: {
    synopsis: 'tail [-n lines] file...',
    description: [
      'Print the last lines of each file. The default count is 10, and -n sets it.',
      'More than one file adds a header. A missing path, a directory, or a bad count prints a shell error. With no file, read piped input.',
    ],
  },
  wc: {
    synopsis: 'wc [-lwc] file...',
    description: [
      'Count lines, words, and characters in each file and print them with the path.',
      '-l, -w, and -c select counts. More than one file adds a total. A missing path or a directory prints a shell error. With no file, read piped input.',
    ],
  },
  grep: {
    synopsis: 'grep [-in] pattern file...',
    description: [
      'Print each line that contains the pattern. The match is a case-sensitive substring, and -i ignores case.',
      '-n prefixes the line number. More than one file prefixes the path. A missing pattern prints a usage error. A missing path or a directory prints a shell error. With no file, read piped input.',
    ],
  },
  sort: {
    synopsis: 'sort [-ru] file...',
    description: [
      'Print the lines of each file in lexicographic order. Several files are combined into one list.',
      '-r reverses the order, and -u prints each distinct line once. A missing path or a directory prints a shell error. With no file, read piped input.',
    ],
  },
  uniq: {
    synopsis: 'uniq [-c] file',
    description: [
      'Print the lines of a file, collapsing each run of adjacent identical lines into one. A repeated line that is not adjacent stays.',
      '-c prefixes each line with its run count, right-aligned in seven columns and followed by a space. A missing path, a directory, or an unknown flag prints a shell error. With no file, read piped input.',
    ],
  },
  nl: {
    synopsis: 'nl [file...]',
    description: [
      'Print each line with its line number. The number is right-aligned in six columns, then a tab, then the line. A longer number widens that field. Blank lines are numbered, and several files are one sequence.',
      'A path resolves from the current directory. A missing path, a directory, or an unknown flag prints a shell error. With no file, read piped input.',
    ],
  },
  rev: {
    synopsis: 'rev [file...]',
    description: [
      'Print each line with its characters reversed. The order of the lines stays the same, and several files are printed in order.',
      'A path resolves from the current directory. A missing path, a directory, or an unknown flag prints a shell error. With no file, read piped input.',
    ],
  },
  tac: {
    synopsis: 'tac [file...]',
    description: [
      'Print the lines of a file in reverse order, last line first. The characters of each line stay the same, and several files are printed in order.',
      'A path resolves from the current directory. A missing path, a directory, or an unknown flag prints a shell error. With no file, read piped input.',
    ],
  },
  cut: {
    synopsis: 'cut {-c LIST | -f LIST} [-d DELIM] [-s] [file...]',
    description: [
      'Select characters with -c or fields with -f. LIST is 1-based: a number, a comma-separated list, or a range (2-4, 2-, -3). Each selected item is printed once, from left to right.',
      '-d sets the field delimiter to one character (default tab). A line with no delimiter is printed whole, and -s skips it. -c and -f cannot be combined, and -d only applies to fields. A missing path, a directory, or a bad list prints a shell error. With no file, read piped input.',
    ],
  },
  tr: {
    synopsis: 'tr [-d|-s] SET1 [SET2]',
    description: [
      'Translate characters in SET1 to the matching characters in SET2. A shorter SET2 repeats its last character. -d deletes SET1, and -s squeezes repeats of SET1.',
      'Sets may use literal characters and ascending ranges such as a-z, A-Z, and 0-9. A reversed range, a missing set, an extra operand, an unknown flag, or no pipe prints a shell error. tr reads only piped input.',
    ],
  },
  seq: {
    synopsis: 'seq [-w] [-s SEP] [FIRST [INCREMENT]] LAST',
    description: [
      'Print integers from FIRST to LAST. FIRST and INCREMENT default to 1. A step that moves away from LAST prints nothing.',
      '-w pads with leading zeros to the width of FIRST and LAST, keeping a minus sign in front. -s joins the numbers with SEP. A missing operand, a non-integer, a zero increment, an unknown flag, or a range longer than 1000 numbers prints a shell error. seq does not read a file or a pipe.',
    ],
  },
  fold: {
    synopsis: 'fold [-s] [-w WIDTH] [file...]',
    description: [
      'Wrap each line to fit in WIDTH columns. The default width is 80. A tab advances to the next multiple of 8.',
      '-s breaks after the last blank that fits, keeping that blank at the end of the segment, and falls back to a hard break when the segment has no blank. A missing path, a directory, a missing -w argument, or a width that is not a positive integer prints a shell error. With no file, read piped input.',
    ],
  },
  paste: {
    synopsis: 'paste [-s] [-d DELIM] [file...]',
    description: [
      'Merge corresponding lines of files, joined by a delimiter. The default delimiter is a tab. A shorter file contributes an empty string for the remaining lines.',
      '-s joins every line of each file into one line. -d sets the delimiter list, which cycles between columns or serial lines, and an empty list joins with no separator. A missing path, a directory, a missing -d argument, or an unknown flag prints a shell error. With no file, read piped input.',
    ],
  },
  diff: {
    synopsis: 'diff [-uqi] FILE1 FILE2',
    description: [
      'Compare FILE1 and FILE2 line by line with a longest-common-subsequence diff. Paths resolve from the current directory. Identical files print nothing.',
      'The default format is classic: a hunk header such as 1c1, then < lines from FILE1 and > lines from FILE2. -u prints a unified diff with ---, +++, @@ hunks, and context lines. -q prints Files FILE1 and FILE2 differ when they differ. -i ignores case. A missing path, a directory, the wrong number of files, or an unknown flag prints a shell error.',
    ],
  },
  comm: {
    synopsis: 'comm [-123i] FILE1 FILE2',
    description: [
      'Compare sorted FILE1 and FILE2 line by line. Paths resolve from the current directory. Default output is three tab-separated columns: lines unique to FILE1, lines unique to FILE2, and lines common to both.',
      '-1, -2, and -3 suppress those columns. -i ignores case when comparing lines. Combined short flags such as -12 and -12i work. A missing path, a directory, the wrong number of files, or an unknown flag prints a shell error.',
    ],
  },
  stat: {
    synopsis: 'stat [-t] path...',
    description: [
      'Print metadata for each path: the name, the type, and read-only permissions. A regular file also shows the UTF-8 byte size, the line count, and the word count. A directory shows its entry count.',
      '-t prints one compact line per path. Paths resolve from the current directory. A missing operand, a missing path, or an unknown flag prints a shell error.',
    ],
  },
  du: {
    synopsis: 'du [-acs] [path...]',
    description: [
      'Print the size of each path. A file size is the character count wc -c prints, the same size ls -l shows. A directory size is the sum of the files under it. With no path, report the current directory.',
      'Default output lists each subdirectory, then the argument. -a also lists files, -s prints only each argument, and -c adds a total. Combined short flags such as -ac and -sc work. Paths resolve from the current directory. A missing path or an unknown flag prints a shell error.',
    ],
  },
  basename: {
    synopsis: 'basename [-a] [-s SUFFIX] NAME...',
    description: [
      'Print the last component of each NAME after removing trailing slashes. A NAME of only slashes prints /. With one NAME and no -a, a second operand is a suffix removed when it matches the end and is not the whole name.',
      '-a prints every NAME. -s removes SUFFIX and implies -a. Paths are strings and need not exist. A missing operand, an extra operand, a missing -s argument, or an unknown flag prints a shell error. basename does not read a file or a pipe.',
    ],
  },
  dirname: {
    synopsis: 'dirname NAME...',
    description: [
      'Print each NAME with its last component removed. Trailing slashes are ignored. A NAME with no directory part prints ., and a root path prints /.',
      'Paths are strings and need not exist. A missing operand or an unknown flag prints a shell error. dirname does not read a file or a pipe.',
    ],
  },
  realpath: {
    synopsis: 'realpath [-m] path...',
    description: [
      'Print the canonical absolute path of each operand. The virtual root is /. . and .. are resolved, and ~ is that same root. Paths resolve from the current directory.',
      'By default every component must exist. -m resolves the path without requiring it to exist. A missing operand, a missing path, a walk through a file, or an unknown flag prints a shell error. realpath does not read a pipe.',
    ],
  },
  which: {
    synopsis: 'which name...',
    description: [
      'Print each name that is a command in this shell. This shell has no PATH, so a found name is printed as itself.',
      'A missing operand, an unknown name, or an unknown flag prints a shell error. which does not read a pipe.',
    ],
  },
  type: {
    synopsis: 'type [-t] name...',
    description: [
      'Report how each name would be interpreted. A known name is a shell command. This shell has no aliases.',
      '-t prints command instead of the longer line. A missing operand, an unknown name, or an unknown flag prints a shell error. type does not read a pipe.',
    ],
  },
  find: {
    synopsis: 'find [path] [-name pattern] [-type f|d]',
    description: [
      'List every path under a directory, one per line, in name order. With no path, start at the current directory. A file prints that path.',
      '-name matches the base name with * and ?. -type f or -type d keeps that kind. A missing path prints a shell error. A bad or missing option value prints a usage error.',
    ],
  },
  cd: {
    synopsis: 'cd [path]',
    description: [
      'Change the current directory. With no path, return home.',
      'A file or a missing path prints a shell error and leaves the directory unchanged.',
    ],
  },
  pwd: {
    synopsis: 'pwd',
    description: [
      'Print the current directory.',
      'The root is ~ and a directory inside it is shown as ~/name.',
    ],
  },
  tree: {
    synopsis: 'tree [path]',
    description: [
      'Print the filesystem as an indented tree, then count directories and files.',
      'With no path it starts at the current directory. A missing path or a file prints a shell error.',
    ],
  },
  history: {
    synopsis: 'history',
    description: [
      'Print previous commands, numbered from 1.',
      'An empty session prints nothing. clear leaves this list in place.',
    ],
  },
  whoami: {
    synopsis: 'whoami',
    description: ['Print the current user, the same name shown in the prompt.'],
  },
  id: {
    synopsis: 'id [-ugnG] [user]',
    description: [
      'Print the user id, group id, and groups. -u prints the user id, -g the group id, and -G the groups. -n prints names instead of numbers and needs -u, -g, or -G.',
      'The current user is the name shown in the prompt. A different user, an extra operand, conflicting only flags, -n without -u/-g/-G, or an unknown flag prints a shell error. id does not read a file or a pipe.',
    ],
  },
  hostname: {
    synopsis: 'hostname',
    description: [
      'Print the host name, the same name shown after @ in the prompt.',
      'An extra operand or an unknown flag prints a shell error. hostname does not read a file or a pipe.',
    ],
  },
  uname: {
    synopsis: 'uname [-asnrvmo]',
    description: [
      'Print system information. With no flag, print the kernel name. -a prints the kernel name, host name, kernel release, kernel version, machine, and operating system.',
      '-s, -n, -r, -v, -m, and -o select those fields, and combined flags print in that order. An extra operand or an unknown flag prints a shell error. uname does not read a file or a pipe.',
    ],
  },
  echo: {
    synopsis: 'echo [text...]',
    description: [
      'Print the arguments joined by single spaces.',
      'With no arguments, print an empty line.',
    ],
  },
  date: {
    synopsis: 'date [-u] [+format]',
    description: [
      'Print the current local date and time. -u prints UTC. With no format the line is a weekday, month, day, time, zone, and year.',
      'A format starts with + and later words belong to it. Conversions are %Y, %m, %d, %H, %M, %S, %a, %A, %b, %B, %e, %Z, and %%. An unknown flag or conversion, or an argument that is not a format, prints a shell error. date does not read a file or a pipe.',
    ],
  },
  uptime: {
    synopsis: 'uptime [-ps]',
    description: [
      'Print the current local time, how long this session has been running, one user, and a load average of 0.00. -p prints a pretty duration, and -s prints when the session started.',
      'An extra operand, -p together with -s, or an unknown flag prints a shell error. uptime does not read a file or a pipe.',
    ],
  },
  cal: {
    synopsis: 'cal [month year]',
    description: [
      'Print a monthly calendar. With no arguments, print the current local month and year. With a month (1-12) and a year (1-9999), print that month.',
      'The title is centered over Su Mo Tu We Th Fr Sa. Days are right-aligned in two columns and separated by spaces. An unknown flag, the wrong number of arguments, or a month or year that is not an integer in range prints a shell error. cal does not read a file or a pipe.',
    ],
  },
  theme: {
    synopsis: 'theme [green|amber|mono]',
    description: [
      'List the color themes and mark the current one, or switch to a named theme.',
      'An unknown name prints a shell error. A switch is remembered after a reload.',
    ],
  },
  neofetch: {
    synopsis: 'neofetch',
    description: [
      'Print a summary card with an ASCII logo and key facts.',
      'Facts come from about, resume, and projects, plus the user, theme, and shell.',
    ],
  },
  man: {
    synopsis: 'man command',
    description: [
      'Print a short manual page for a command.',
      'With no command, or for an unknown name, print a shell error.',
    ],
  },
} as const satisfies Record<CommandName, PageBody>

export function manualPage(name: string): ManualPage | null {
  const command = COMMANDS.find((entry) => entry.name === name)
  if (!command) {
    return null
  }

  const body = PAGES[command.name]
  return {
    name: command.name,
    summary: command.description,
    synopsis: body.synopsis,
    description: body.description,
  }
}

function formatManual(page: ManualPage): string[] {
  return [
    'NAME',
    `    ${page.name} — ${page.summary}`,
    '',
    'SYNOPSIS',
    `    ${page.synopsis}`,
    '',
    'DESCRIPTION',
    ...page.description.map((line) => `    ${line}`),
  ]
}

export function manCommand(args: readonly string[]): string[] {
  if (args.length === 0) {
    return ['man: what manual page do you want?']
  }

  if (args.length > 1) {
    return ['man: too many arguments']
  }

  const name = args[0] ?? ''
  const page = manualPage(name)
  if (!page) {
    return [`man: no manual entry for ${name}`]
  }

  return formatManual(page)
}
