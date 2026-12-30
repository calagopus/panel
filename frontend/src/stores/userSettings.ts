import { create } from 'zustand';
import { UserSettingsMap } from '@/lib/schemas/user/settings.ts';

export type UserSettingSyncStatus = 'saving' | 'saved' | 'retrying' | 'failed';

export interface UserSettingsStore {
  userUuid: string | null;
  serverLoaded: boolean;
  synced: UserSettingsMap;
  local: UserSettingsMap;
  syncStatus: Record<string, UserSettingSyncStatus>;
}

export const useUserSettingsStore = create<UserSettingsStore>()(() => ({
  userUuid: null,
  serverLoaded: false,
  synced: {},
  local: {},
  syncStatus: {},
}));
