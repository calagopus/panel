import { z } from 'zod';
import { adminSettingsRatelimitsSchema } from '@/lib/schemas/admin/settings.ts';

type RatelimitsFormValues = z.infer<typeof adminSettingsRatelimitsSchema>;
type RatelimitsFormKey = Exclude<keyof RatelimitsFormValues, 'exemptIps' | 'exemptApiKeys'>;

export interface RatelimitEndpoint {
  label: string;
  key: RatelimitsFormKey;
}

export const ratelimitEndpoints: RatelimitEndpoint[] = [
  { label: 'auth/register', key: 'authRegister' },
  { label: 'auth/login', key: 'authLogin' },
  { label: 'auth/login/checkpoint', key: 'authLoginCheckpoint' },
  { label: 'auth/login/checkpoint/email', key: 'authLoginCheckpointEmail' },
  { label: 'auth/login/security-key', key: 'authLoginSecurityKey' },
  { label: 'auth/password/forgot', key: 'authPasswordForgot' },
  { label: 'auth/password/reset', key: 'authPasswordReset' },
  { label: 'auth/email/verify', key: 'authEmailVerification' },
  { label: 'client', key: 'client' },
  { label: 'client/account/email/resend-verification', key: 'clientAccountEmailResendVerification' },
  { label: 'client/account/reauthentication', key: 'clientAccountReauthentication' },
  { label: 'client/account/reauthentication/email', key: 'clientAccountReauthenticationEmail' },
  { label: 'client/account/reauthentication/security-key', key: 'clientAccountReauthenticationSecurityKey' },
  { label: 'client/servers/backups/create', key: 'clientServersBackupsCreate' },
  { label: 'client/servers/files/pull', key: 'clientServersFilesPull' },
  { label: 'client/servers/files/pull/query', key: 'clientServersFilesPullQuery' },
  { label: 'client/servers/subusers/create', key: 'clientServersSubusersCreate' },
  { label: 'client/teams/members/create', key: 'clientTeamsMembersCreate' },
  { label: 'remote', key: 'remote' },
  { label: 'remote/sftp/auth', key: 'remoteSftpAuth' },
  { label: 'remote/enroll', key: 'remoteEnroll' },
];

export const ratelimitsEmptyFormValues: RatelimitsFormValues = {
  ...(Object.fromEntries(ratelimitEndpoints.map(({ key }) => [key, { hits: 0, windowSeconds: 0 }])) as Pick<
    RatelimitsFormValues,
    RatelimitsFormKey
  >),
  exemptIps: [],
  exemptApiKeys: [],
};

export const ratelimitsToFormValues = (ratelimits: RatelimitsFormValues): Partial<RatelimitsFormValues> => ({
  ...ratelimits,
});
