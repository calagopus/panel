import { z } from 'zod';
import { getDisabledServerPermissionGroups } from '@/lib/domain/server.ts';
import { permissionMapSchema } from '@/lib/schemas/generic.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';

export function appendInheritedIgnoredFiles(ignoredFiles: string[], inherited: string[]): string[] {
  return inherited.length === 0 ? ignoredFiles : [...ignoredFiles, ...inherited];
}

export function endsWithInheritedIgnoredFiles(ignoredFiles: string[], inherited: string[]): boolean {
  const offset = ignoredFiles.length - inherited.length;

  return offset >= 0 && inherited.every((pattern, index) => ignoredFiles[offset + index] === pattern);
}

export function stripInheritedIgnoredFiles(ignoredFiles: string[], inherited: string[]): string[] {
  if (inherited.length === 0 || !endsWithInheritedIgnoredFiles(ignoredFiles, inherited)) {
    return ignoredFiles;
  }

  return ignoredFiles.slice(0, ignoredFiles.length - inherited.length);
}

export function getGrantableSubuserPermissions(
  server: z.infer<typeof serverSchema>,
  permissions: z.infer<typeof permissionMapSchema>,
): string[] {
  const disabledGroups = getDisabledServerPermissionGroups(server.eggConfiguration);
  const filters = window.extensionContext.extensionRegistry.pages.server.subusers.permissionFilters;
  const ownsAll = server.permissions.includes('*');

  return Object.entries(permissions)
    .filter(([category]) => !disabledGroups.has(category))
    .flatMap(([category, entry]) => Object.keys(entry.permissions).map((permission) => `${category}.${permission}`))
    .filter(
      (permission) =>
        (ownsAll || server.permissions.includes(permission)) && filters.every((filter) => filter(permission, server)),
    );
}
