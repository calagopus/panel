import { z } from 'zod';
import { StateCreator } from 'zustand';
import getUpdates from '@/api/admin/system/updates/getUpdates.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { adminSettingsSchema } from '@/lib/schemas/admin/settings.ts';
import { adminUpdateInformationSchema } from '@/lib/schemas/admin/system.ts';
import { AdminStore } from '@/stores/admin.tsx';

export interface SettingsSlice extends z.infer<typeof adminSettingsSchema> {
  updateInformation: z.infer<typeof adminUpdateInformationSchema> | null;
  updateInformationError: string | null;

  setSettings: (settings: z.infer<typeof adminSettingsSchema>) => void;
  updateSettings: (settings: Partial<z.infer<typeof adminSettingsSchema>>) => void;
  setUpdateInformation: (updateInformation: z.infer<typeof adminUpdateInformationSchema> | null) => void;
  loadUpdateInformation: () => Promise<void>;
}

export const createSettingsSlice: StateCreator<AdminStore, [], [], SettingsSlice> = (set): SettingsSlice => ({
  oobeStep: null,
  storageDriver: {
    type: 'filesystem',
    path: '',
  },
  mailMode: {
    type: 'none',
  },
  captchaProvider: {
    type: 'none',
  },
  app: {
    name: '',
    icon: '',
    iconLight: null,
    language: '',
    url: '',
    additionalUrls: [],
    banner: null,
    bannerLight: null,
    twoFactorRequirement: 'none',
    emailTwoFactorEnabled: false,
    twoFactorAcceptedMethods: ['totp', 'security_key'],
    emailVerificationRequired: false,
    emailVerificationRequiredForCredentials: false,
    sessionCookie: '',
    sessionDurationSeconds: 3600,
    reauthenticationWindowSeconds: 600,
    telemetryEnabled: true,
    registrationEnabled: true,
    passwordLoginEnabled: true,
  },
  metadata: {
    description: null,
    themeColor: '#6c5ce7',
    ogImage: null,
    twitterCard: 'summary_large_image',
    indexable: true,
    pwaEnabled: true,
    pwaName: null,
    pwaShortName: null,
    pwaDisplay: 'standalone',
    pwaBackgroundColor: '#222222',
    pwaIcons: [],
    pwaScreenshots: [],
    pwaShortcuts: [],
    pwaCategories: [],
  },
  server: {
    maxFileManagerViewSize: 10 * 1024 * 1024 * 1024,
    maxFileManagerContentSearchSize: 5 * 1024 * 1024 * 1024,
    maxFileManagerSearchResults: 100,
    maxSubuserCount: 25,
    maxScheduleStepCount: 50,
    maxBackupGroupCount: 10,
    maxFirewallRuleCount: 100,
    maxFirewallRuleSourceCount: 50,
    maxTunnelConnectionCount: 25,
    maxTunnelPortCount: 10,
    maxDatabaseInstanceDatabaseCount: 10,
    maxDatabaseInstanceUserCount: 10,
    allowOverwritingCustomDockerImage: true,
    allowViewingInstallationLogs: true,
    allowAcknowledgingInstallationFailure: true,
    allowViewingTransferProgress: true,
    trash: {
      retention: 7 * 24 * 60 * 60,
      usageThreshold: 90,
    },
    allowChangingTrashSettings: true,
    containerPrelude: '\x1b[1m\x1b[33mcontainer@calagopus~ \x1b[0m',
  },
  user: {
    maxServerGroupCount: 25,
    maxApiKeyCount: 50,
    maxCommandSnippetCount: 100,
    maxSecurityKeyCount: 50,
    maxSshKeyCount: 50,
    maxSettingsCount: 512,
    maxSettingsValueBytes: 16384,
    maxTeamCount: 10,
    maxTeamMemberCount: 50,
    maxTeamPresetCount: 25,
    allowChangingLanguage: true,
    allowChangingAvatar: true,
    allowCreatingTeams: true,
    allowDeletingAccount: false,
    routeOrder: null,
  },
  webauthn: {
    enabled: true,
    allowDiscoverable: true,
    rpId: '',
    rpOrigin: '',
    authenticationTimeoutSeconds: 300,
    registrationTimeoutSeconds: 300,
  },
  activity: {
    adminLogRetentionDays: 180,
    adminLogRetentionCount: null,
    userLogRetentionDays: 180,
    userLogRetentionCount: null,
    teamLogRetentionDays: 180,
    teamLogRetentionCount: null,
    serverLogRetentionDays: 90,
    serverLogRetentionCount: null,
    serverLogAdminActivity: true,
    serverLogScheduleActivity: true,
    serverHideActivityIps: 'none',
    teamHideActivityIps: 'none',
  },
  ratelimits: {
    authRegister: {
      hits: 0,
      windowSeconds: 0,
    },
    authLogin: {
      hits: 0,
      windowSeconds: 0,
    },
    authLoginCheckpoint: {
      hits: 0,
      windowSeconds: 0,
    },
    authLoginCheckpointEmail: {
      hits: 0,
      windowSeconds: 0,
    },
    authLoginSecurityKey: {
      hits: 0,
      windowSeconds: 0,
    },
    authPasswordForgot: {
      hits: 0,
      windowSeconds: 0,
    },
    authPasswordReset: {
      hits: 0,
      windowSeconds: 0,
    },
    authEmailVerification: {
      hits: 0,
      windowSeconds: 0,
    },
    client: {
      hits: 0,
      windowSeconds: 0,
    },
    clientAccountEmailResendVerification: {
      hits: 0,
      windowSeconds: 0,
    },
    clientAccountReauthentication: {
      hits: 0,
      windowSeconds: 0,
    },
    clientAccountReauthenticationEmail: {
      hits: 0,
      windowSeconds: 0,
    },
    clientAccountReauthenticationSecurityKey: {
      hits: 0,
      windowSeconds: 0,
    },
    clientServersBackupsCreate: {
      hits: 0,
      windowSeconds: 0,
    },
    clientServersFilesPull: {
      hits: 0,
      windowSeconds: 0,
    },
    clientServersFilesPullQuery: {
      hits: 0,
      windowSeconds: 0,
    },
    clientServersSubusersCreate: {
      hits: 0,
      windowSeconds: 0,
    },
    clientTeamsMembersCreate: {
      hits: 0,
      windowSeconds: 0,
    },
    remote: {
      hits: 0,
      windowSeconds: 0,
    },
    remoteSftpAuth: {
      hits: 0,
      windowSeconds: 0,
    },
    remoteEnroll: {
      hits: 0,
      windowSeconds: 0,
    },
    exemptIps: [],
    exemptApiKeys: [],
  },
  apiDocs: {
    access: 'everyone',
    groups: ['auth', 'client', 'admin', 'remote', 'other'],
    hiddenPaths: [],
  },
  updates: {
    wingsReleaseToken: null,
    dbAgentReleaseToken: null,
  },

  updateInformation: null,
  updateInformationError: null,

  setSettings: (value) =>
    set(() => ({
      storageDriver: value.storageDriver,
      mailMode: value.mailMode,
      captchaProvider: value.captchaProvider,
      app: value.app,
      metadata: value.metadata,
      server: value.server,
      user: value.user,
      webauthn: value.webauthn,
      activity: value.activity,
      ratelimits: value.ratelimits,
      apiDocs: value.apiDocs,
      updates: value.updates,
    })),
  updateSettings: (value) =>
    set((state) => ({
      ...(value.storageDriver ? { storageDriver: value.storageDriver } : {}),
      ...(value.mailMode ? { mailMode: value.mailMode } : {}),
      ...(value.captchaProvider ? { captchaProvider: value.captchaProvider } : {}),
      ...(value.app ? { app: { ...state.app, ...value.app } } : {}),
      ...(value.metadata ? { metadata: { ...state.metadata, ...value.metadata } } : {}),
      ...(value.server ? { server: { ...state.server, ...value.server } } : {}),
      ...(value.user ? { user: { ...state.user, ...value.user } } : {}),
      ...(value.webauthn ? { webauthn: { ...state.webauthn, ...value.webauthn } } : {}),
      ...(value.activity ? { activity: { ...state.activity, ...value.activity } } : {}),
      ...(value.ratelimits ? { ratelimits: { ...state.ratelimits, ...value.ratelimits } } : {}),
      ...(value.apiDocs ? { apiDocs: { ...state.apiDocs, ...value.apiDocs } } : {}),
      ...(value.updates ? { updates: { ...state.updates, ...value.updates } } : {}),
    })),
  setUpdateInformation: (value) => set((state) => ({ ...state, updateInformation: value })),
  loadUpdateInformation: async () => {
    set((state) => ({ ...state, updateInformationError: null }));

    try {
      const updateInformation = await getUpdates();
      set((state) => ({ ...state, updateInformation }));
    } catch (error) {
      set((state) => ({ ...state, updateInformationError: httpErrorToHuman(error) }));
    }
  },
});
