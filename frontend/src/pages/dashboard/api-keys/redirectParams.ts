import { z } from 'zod';
import { permissionMapSchema } from '@/lib/schemas/generic.ts';
import { getTranslations } from '@/providers/TranslationProvider.tsx';

export const PERMISSION_GROUPS = ['userPermissions', 'serverPermissions', 'adminPermissions'] as const;

export type PermissionGroup = (typeof PERMISSION_GROUPS)[number];

export type PermissionSets = Record<PermissionGroup, string[]>;

export const permissionGroupLabel = (group: PermissionGroup): string => {
  const { t } = getTranslations();

  switch (group) {
    case 'userPermissions':
      return t('pages.account.apiKeys.form.userPermissions', {});
    case 'serverPermissions':
      return t('pages.account.apiKeys.form.serverPermissions', {});
    case 'adminPermissions':
      return t('pages.account.apiKeys.form.adminPermissions', {});
  }
};

const permissionGroupParams: Record<PermissionGroup, string> = {
  userPermissions: 'user_permissions',
  serverPermissions: 'server_permissions',
  adminPermissions: 'admin_permissions',
};

export type PermissionTone = 'added' | 'existing' | 'removed';

export interface RequestedPermission {
  permission: string;
  tone?: PermissionTone;
}

function parsePermissionParam(
  searchParams: URLSearchParams,
  param: string,
  available: z.infer<typeof permissionMapSchema>,
): string[] {
  const availableKeys = new Set(
    Object.entries(available).flatMap(([category, { permissions: perms }]) =>
      Object.keys(perms).map((perm) => `${category}.${perm}`),
    ),
  );

  return Array.from(
    new Set(
      (searchParams.get(param)?.split(',') ?? []).map((perm) => perm.trim()).filter((perm) => availableKeys.has(perm)),
    ),
  ).sort();
}

export function parseRequestedPermissions(
  searchParams: URLSearchParams,
  availablePermissions: Record<PermissionGroup, z.infer<typeof permissionMapSchema>>,
  isAdmin: boolean,
): PermissionSets {
  const parse = (group: PermissionGroup) =>
    parsePermissionParam(searchParams, permissionGroupParams[group], availablePermissions[group]);

  return {
    userPermissions: parse('userPermissions'),
    serverPermissions: parse('serverPermissions'),
    adminPermissions: isAdmin ? parse('adminPermissions') : [],
  };
}

export function getDroppedPermissions(searchParams: URLSearchParams, accepted: PermissionSets): string[] {
  const kept = new Set(PERMISSION_GROUPS.flatMap((group) => accepted[group]));

  return Array.from(
    new Set(
      PERMISSION_GROUPS.flatMap((group) =>
        (searchParams.get(permissionGroupParams[group])?.split(',') ?? [])
          .map((perm) => perm.trim())
          .filter((perm) => perm && !kept.has(perm)),
      ),
    ),
  ).sort();
}

const BLOCKED_CALLBACK_PROTOCOLS = ['javascript:', 'data:', 'vbscript:', 'blob:', 'filesystem:', 'file:', 'about:'];

export function parseCallbackUrl(searchParams: URLSearchParams): URL | null {
  const raw = searchParams.get('callback_url');
  if (!raw) return null;

  try {
    const url = new URL(raw);

    return BLOCKED_CALLBACK_PROTOCOLS.includes(url.protocol) ? null : url;
  } catch {
    return null;
  }
}

export function callbackUrlLabel(url: URL): string {
  return url.origin !== 'null' ? url.origin : `${url.protocol}${url.host && `//${url.host}`}`;
}

interface ResolvedPermissions {
  final: string[];
  entries: RequestedPermission[];
  changed: boolean;
}

function resolvePermissions(existing: string[], requested: string[], replace: boolean): ResolvedPermissions {
  const final = replace ? [...requested].sort() : Array.from(new Set([...existing, ...requested])).sort();
  const entries: RequestedPermission[] = Array.from(new Set([...existing, ...final]))
    .sort()
    .map((permission) => ({
      permission,
      tone: !final.includes(permission) ? 'removed' : existing.includes(permission) ? 'existing' : 'added',
    }));

  return { final, entries, changed: entries.some((entry) => entry.tone !== 'existing') };
}

export function resolvePermissionSets(
  existing: PermissionSets,
  requested: PermissionSets,
  replace: boolean,
  isAdmin: boolean,
): Record<PermissionGroup, ResolvedPermissions> {
  return {
    userPermissions: resolvePermissions(existing.userPermissions, requested.userPermissions, replace),
    serverPermissions: resolvePermissions(existing.serverPermissions, requested.serverPermissions, replace),
    adminPermissions: isAdmin
      ? resolvePermissions(existing.adminPermissions, requested.adminPermissions, replace)
      : { final: existing.adminPermissions, entries: [], changed: false },
  };
}
