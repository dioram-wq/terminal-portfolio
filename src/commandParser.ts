export const COMMANDS = [
  { name: 'help', description: 'List available commands' },
  { name: 'clear', description: 'Clear the scrollback log' },
  { name: 'about', description: 'Print a short introduction' },
  { name: 'projects', description: 'List selected projects' },
  { name: 'resume', description: 'Show education and skills' },
  { name: 'ls', description: 'List directory contents' },
  { name: 'cat', description: 'Print a file' },
  { name: 'head', description: 'Print the first lines of a file' },
  { name: 'tail', description: 'Print the last lines of a file' },
  { name: 'wc', description: 'Count lines, words, and characters' },
  { name: 'grep', description: 'Print lines that match a pattern' },
  { name: 'sort', description: 'Sort lines of a file' },
  { name: 'uniq', description: 'Collapse adjacent duplicate lines' },
  { name: 'nl', description: 'Number the lines of a file' },
  { name: 'rev', description: 'Reverse the characters in each line' },
  { name: 'tac', description: 'Reverse the order of the lines' },
  { name: 'cut', description: 'Select characters or fields from each line' },
  { name: 'tr', description: 'Translate or delete characters' },
  { name: 'seq', description: 'Print a sequence of numbers' },
  { name: 'fold', description: 'Wrap lines to a maximum width' },
  { name: 'paste', description: 'Merge lines of files' },
  { name: 'diff', description: 'Compare two files line by line' },
  { name: 'comm', description: 'Compare two sorted files line by line' },
  { name: 'stat', description: 'Show file or directory metadata' },
  { name: 'du', description: 'Show file and directory sizes' },
  { name: 'basename', description: 'Print the last component of a path' },
  { name: 'dirname', description: 'Print the directory part of a path' },
  { name: 'realpath', description: 'Print the resolved absolute path' },
  { name: 'which', description: 'Locate a command name' },
  { name: 'type', description: 'Show how a name is interpreted' },
  { name: 'find', description: 'List paths under a directory' },
  { name: 'cd', description: 'Change the current directory' },
  { name: 'pwd', description: 'Print the current directory' },
  { name: 'tree', description: 'Print the directory tree' },
  { name: 'history', description: 'Print previous commands' },
  { name: 'whoami', description: 'Print the current user' },
  { name: 'id', description: 'Print user and group identity' },
  { name: 'hostname', description: 'Print the host name' },
  { name: 'uname', description: 'Print system information' },
  { name: 'echo', description: 'Print the arguments' },
  { name: 'date', description: 'Print the current date and time' },
  { name: 'uptime', description: 'Print how long the session has been running' },
  { name: 'cal', description: 'Print a monthly calendar' },
  { name: 'theme', description: 'List or switch color themes' },
  { name: 'neofetch', description: 'Print a summary card' },
  { name: 'man', description: 'Show the manual for a command' },
] as const

export const KNOWN_COMMANDS = COMMANDS.map((command) => command.name)

export type ParseResult =
  | { kind: 'command'; name: string; args: string[] }
  | { kind: 'empty' }
  | { kind: 'unknown'; name: string }

export function parseCommand(
  line: string,
  knownCommands: readonly string[] = KNOWN_COMMANDS,
): ParseResult {
  const normalized = line.trim().replace(/\s+/g, ' ')
  if (normalized === '') {
    return { kind: 'empty' }
  }

  const [name, ...args] = normalized.split(' ')
  if (!knownCommands.includes(name)) {
    return { kind: 'unknown', name }
  }

  return { kind: 'command', name, args }
}
