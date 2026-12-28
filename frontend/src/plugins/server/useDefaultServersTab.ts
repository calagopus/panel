import { z } from 'zod';
import { useUserSetting } from '@/lib/userSettings.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';

export const DEFAULT_SERVERS_TAB_KEY = 'dashboard::start_on_grouped_servers';

const serversTabSchema = z.enum(['all', 'grouped', 'others']);
const defaultServersTabSchema = z.union([
  serversTabSchema,
  z.boolean().transform((grouped): ServersTab => (grouped ? 'grouped' : 'all')),
]);

export type ServersTab = z.infer<typeof serversTabSchema>;

export function useDefaultServersTab() {
  const [stored, setDefaultServersTab] = useUserSetting<ServersTab>(
    DEFAULT_SERVERS_TAB_KEY,
    defaultServersTabSchema,
    'all',
  );
  const canReadOthers = useAdminCan('servers.read');
  const defaultServersTab: ServersTab = stored === 'others' && !canReadOthers ? 'all' : stored;

  return [defaultServersTab, setDefaultServersTab] as const;
}
