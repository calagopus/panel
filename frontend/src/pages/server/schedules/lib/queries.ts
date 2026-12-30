import { queryKeys } from '@/lib/queryKeys.ts';

export const allSchedulesKey = (serverUuid: string) => [...queryKeys.server(serverUuid).schedules.all(), 'every'];

export const folderListingKey = (serverUuid: string, path: string) =>
  [...queryKeys.server(serverUuid).files.all(), 'folder-listing', path] as const;

export const patternMatchesKey = (serverUuid: string, root: string, pattern: string) =>
  [...queryKeys.server(serverUuid).files.all(), 'pattern-matches', root, pattern] as const;
