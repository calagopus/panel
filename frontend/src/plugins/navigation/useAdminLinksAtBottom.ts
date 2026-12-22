import { z } from 'zod';
import { useUserSetting } from '@/lib/userSettings.ts';

export const ADMIN_LINKS_AT_BOTTOM_KEY = 'app::admin_links_at_bottom';

const adminLinksAtBottomSchema = z.boolean();

export function useAdminLinksAtBottom() {
  return useUserSetting(ADMIN_LINKS_AT_BOTTOM_KEY, adminLinksAtBottomSchema, false);
}
