const SPECIAL = /[*?[{\\]/;

const escapeRegex = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');

export interface FileMatch {
  path: string;
  directory: boolean;
}

interface Glob {
  matches: (path: string, directory: boolean) => boolean;
  maxDepth: number | null;
}

export interface FilePattern {
  prefix: string;
  glob: Glob | null;
}

function globToRegex(glob: string): RegExp | null {
  let source = '';
  let braces = 0;
  let i = 0;

  const atSegmentStart = (index: number) => index === 0 || glob[index - 1] === '/';

  while (i < glob.length) {
    const char = glob[i];

    if (char === '\\') {
      if (i + 1 >= glob.length) return null;
      source += escapeRegex(glob[i + 1]);
      i += 2;
    } else if (char === '*') {
      let end = i;
      while (glob[end] === '*') end++;

      if (end - i === 2 && atSegmentStart(i) && glob[end] === '/') {
        source += '(?:.*/)?';
        i = end + 1;
      } else if (end - i === 2 && atSegmentStart(i) && end === glob.length) {
        source += '.+';
        i = end;
      } else {
        source += '[^/]*';
        i = end;
      }
    } else if (char === '?') {
      source += '[^/]';
      i++;
    } else if (char === '[') {
      const negated = glob[i + 1] === '!' || glob[i + 1] === '^';
      const start = i + (negated ? 2 : 1);
      const end = glob.indexOf(']', start + 1);
      if (end === -1) return null;

      const members = glob.slice(start, end).replace(/[\\\]^[]/g, '\\$&');
      source += `(?!/)[${negated ? '^' : ''}${members}]`;
      i = end + 1;
    } else if (char === '{') {
      braces++;
      source += '(?:';
      i++;
    } else if (char === '}') {
      if (braces === 0) return null;
      braces--;
      source += ')';
      i++;
    } else if (char === ',' && braces > 0) {
      source += '|';
      i++;
    } else {
      source += escapeRegex(char);
      i++;
    }
  }

  if (braces > 0) return null;

  try {
    return new RegExp(`^${source}$`, 's');
  } catch {
    return null;
  }
}

export function parsePattern(pattern: string): FilePattern | null {
  const segments = pattern.split('/');
  if (segments.includes('..')) return null;

  const firstSpecial = segments.findIndex((segment) => SPECIAL.test(segment));
  const literals = firstSpecial === -1 ? segments : segments.slice(0, firstSpecial);
  const prefix = literals.filter((segment) => segment !== '' && segment !== '.').join('/');
  if (firstSpecial === -1) return prefix ? { prefix, glob: null } : null;

  const rest = segments.slice(firstSpecial).join('/').trimEnd();
  const directoriesOnly = rest.endsWith('/');
  const regex = globToRegex(directoriesOnly ? rest.slice(0, -1) : rest);
  if (!regex) return null;

  return {
    prefix,
    glob: {
      matches: (path, directory) => (directory || !directoriesOnly) && regex.test(path),
      maxDepth: rest.includes('**') ? null : rest.split('/').length,
    },
  };
}

export const escapePattern = (name: string) => name.replace(/[*?[\]{}\\]/g, '\\$&');

function literalName(entry: string): string | null {
  return SPECIAL.test(entry.replace(/\\./g, '')) ? null : entry.replace(/\\(.)/g, '$1');
}

export interface FileEntry {
  kind: 'name' | 'pattern';
  value: string;
}

export const hasSpecialCharacters = (text: string) => SPECIAL.test(text);

export function parseTyped(text: string): FileEntry {
  const name = literalName(text);
  return name === null ? { kind: 'pattern', value: text } : { kind: 'name', value: name };
}

export function readEntries(files: string[], wildcards: boolean): FileEntry[] {
  return files.map((file) => (wildcards ? parseTyped(file) : { kind: 'name', value: file }));
}

export function writeEntries(entries: FileEntry[]): { files: string[]; wildcards: boolean } {
  const wildcards = entries.some((entry) => entry.kind === 'pattern');

  return {
    wildcards,
    files: entries.map(({ kind, value }) => (wildcards && kind === 'name' ? escapePattern(value) : value)),
  };
}

export const normalizePath = (path: string) =>
  path
    .split('/')
    .filter((segment) => segment !== '' && segment !== '.')
    .join('/');

const parentOf = (path: string) => path.slice(0, Math.max(path.lastIndexOf('/'), 0));

export interface Expansion {
  matches: FileMatch[];
  truncated: boolean;
}

export interface ExpandLimits {
  directories: number;
  matches: number;
}

export async function expandPattern(
  { prefix, glob }: FilePattern,
  list: (directory: string) => Promise<{ entries: FileMatch[]; truncated: boolean }>,
  limits: ExpandLimits,
): Promise<Expansion> {
  if (!glob) return { matches: [], truncated: false };

  const matches: FileMatch[] = [];
  const base = prefix ? `${prefix}/` : '';
  let truncated = false;
  let visited = 0;
  let level = [prefix];

  while (level.length > 0) {
    const allowed = level.slice(0, limits.directories - visited);
    if (allowed.length < level.length) truncated = true;
    visited += allowed.length;

    const next: string[] = [];
    for (let i = 0; i < allowed.length; i += 4) {
      const listings = await Promise.all(allowed.slice(i, i + 4).map(list));

      for (const listing of listings) {
        truncated ||= listing.truncated;

        for (const entry of listing.entries) {
          const relative = entry.path.slice(base.length);

          if (glob.matches(relative, entry.directory)) {
            if (matches.length >= limits.matches) return { matches, truncated: true };
            matches.push(entry);
          } else if (entry.directory && (glob.maxDepth === null || relative.split('/').length < glob.maxDepth)) {
            next.push(entry.path);
          }
        }
      }
    }

    level = next;
  }

  return { matches, truncated };
}

export function removeNested(matches: FileMatch[]): FileMatch[] {
  const paths = new Set(matches.map((match) => match.path));
  const unique = new Map(matches.map((match) => [match.path, match])).values();

  return [...unique].filter((match) => coveringParent(match.path, paths) === null);
}

export function coveringParent(path: string, selected: ReadonlySet<string>): string | null {
  for (let parent = parentOf(path); parent; parent = parentOf(parent)) if (selected.has(parent)) return parent;

  return null;
}
