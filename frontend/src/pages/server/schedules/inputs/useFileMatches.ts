import { QueryClient, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { join } from 'pathe';
import loadDirectory from '@/api/server/files/loadDirectory.ts';
import searchFiles from '@/api/server/files/searchFiles.ts';
import statFiles from '@/api/server/files/statFiles.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { folderListingKey, patternMatchesKey } from '../lib/queries.ts';
import {
  expandPattern,
  Expansion,
  FileEntry,
  FileMatch,
  FilePattern,
  normalizePath,
  parsePattern,
  removeNested,
} from '../lib/wildcards.ts';

const STALE_MS = 30_000;
const MAX_PAGES = 5;
const LIMITS = { directories: 50, matches: 1000 };

export interface FolderEntry {
  name: string;
  directory: boolean;
  symlink: boolean;
}

interface FolderListing {
  entries: FolderEntry[];
  truncated: boolean;
}

export function folderListingQuery(serverUuid: string, path: string) {
  return {
    queryKey: folderListingKey(serverUuid, path),
    queryFn: async (): Promise<FolderListing> => {
      const entries: FolderEntry[] = [];

      for (let page = 1; page <= MAX_PAGES; page++) {
        const { data, total } = (await loadDirectory(serverUuid, path, page, 'name_asc')).entries;
        entries.push(...data.map(({ name, directory, symlink }) => ({ name, directory, symlink })));
        if (data.length === 0 || entries.length >= total) return { entries, truncated: false };
      }

      return { entries, truncated: true };
    },
    staleTime: STALE_MS,
    retry: false,
    meta: { progress: false },
  };
}

async function searchMatches(
  serverUuid: string,
  root: string,
  { prefix, glob }: FilePattern,
  pattern: string,
): Promise<FileMatch[]> {
  const name = pattern.split('/').at(-1) ?? '';
  if (!glob || !name || name === '**' || name.startsWith('!')) return [];

  const { entries } = await searchFiles(serverUuid, {
    root: join(root, prefix),
    pathFilter: { include: [name], exclude: [], caseInsensitive: false },
    sizeFilter: null,
    contentFilter: null,
  });

  return entries
    .filter((entry) => glob.matches(entry.name, false))
    .map((entry) => ({ path: prefix ? `${prefix}/${entry.name}` : entry.name, directory: false }));
}

async function findMatches(
  queryClient: QueryClient,
  serverUuid: string,
  root: string,
  pattern: string,
): Promise<Expansion> {
  const parsed = parsePattern(pattern);
  if (!parsed) return { matches: [], truncated: false };

  const expansion = await expandPattern(
    parsed,
    async (directory) => {
      try {
        const { entries, truncated } = await queryClient.fetchQuery(
          folderListingQuery(serverUuid, join(root, directory)),
        );

        return {
          entries: entries.map((entry) => ({
            path: directory ? `${directory}/${entry.name}` : entry.name,
            directory: entry.directory && !entry.symlink,
          })),
          truncated,
        };
      } catch (error) {
        if (error instanceof AxiosError && error.response?.status === 404) return { entries: [], truncated: false };
        throw error;
      }
    },
    LIMITS,
  );
  if (!expansion.truncated || expansion.matches.length >= LIMITS.matches) return expansion;

  const found = await searchMatches(serverUuid, root, parsed, pattern).catch(() => []);
  return { matches: removeNested([...expansion.matches, ...found]).slice(0, LIMITS.matches), truncated: true };
}

export type EntryStatus =
  | { state: 'unknown' }
  | { state: 'checking' }
  | { state: 'failed' }
  | { state: 'invalid' }
  | { state: 'checked'; matches: FileMatch[]; truncated: boolean };

interface Options {
  serverUuid: string;
  root: string | null;
  entries: FileEntry[];
  exclude?: string;
}

export default function useFileMatches({ serverUuid, root, entries, exclude }: Options): EntryStatus[] {
  const queryClient = useQueryClient();

  const usesPatterns = entries.some((entry) => entry.kind === 'pattern');
  const names = [...new Set(entries.filter(({ kind }) => kind === 'name').map(({ value }) => normalizePath(value)))]
    .filter(Boolean)
    .sort();
  const patterns = [...new Set(entries.filter(({ kind }) => kind === 'pattern').map(({ value }) => value))];

  const stat = useQuery({
    queryKey: queryKeys.server(serverUuid).files.pathStat(root ?? '', names),
    queryFn: () => statFiles(serverUuid, root ?? '/', names),
    enabled: root !== null && names.length > 0,
    staleTime: STALE_MS,
    placeholderData: (previous) => previous,
    retry: false,
    meta: { progress: false },
  });

  const expansions = useQueries({
    queries: patterns.map((pattern) => ({
      queryKey: patternMatchesKey(serverUuid, root ?? '', pattern),
      queryFn: () => findMatches(queryClient, serverUuid, root ?? '/', pattern),
      enabled: root !== null && parsePattern(pattern) !== null,
      staleTime: STALE_MS,
      retry: false,
      meta: { progress: false },
    })),
  });

  return entries.map(({ kind, value }): EntryStatus => {
    if (kind === 'name') {
      const name = normalizePath(value);
      if (!name || (usesPatterns && name.split('/').includes('..'))) return { state: 'invalid' };
      if (root === null) return { state: 'unknown' };

      const found = stat.data?.find((entry) => entry.name === name);
      if (found) {
        return {
          state: 'checked',
          matches: [{ path: name, directory: found.directory && !found.symlink }],
          truncated: false,
        };
      }
      if (stat.isError) return { state: 'failed' };
      return stat.isPending || stat.isPlaceholderData
        ? { state: 'checking' }
        : { state: 'checked', matches: [], truncated: false };
    }

    if (parsePattern(value) === null) return { state: 'invalid' };
    if (root === null) return { state: 'unknown' };

    const expansion = expansions[patterns.indexOf(value)];
    if (expansion.data) {
      const matches = expansion.data.matches.filter((match) => match.path !== exclude);
      return { state: 'checked', matches, truncated: expansion.data.truncated };
    }
    return { state: expansion.isError ? 'failed' : 'checking' };
  });
}
