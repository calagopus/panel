import { z } from 'zod';
import type { FieldDef } from '@/elements/form-engine/index.ts';
import { ignorePasswordManagerProps } from '@/lib/passwordManager.ts';
import { adminSettingsEmailSchema, adminSettingsEmailUpdateSchema } from '@/lib/schemas/admin/settings.ts';
import { secretPatch } from '@/lib/secrets.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { DiscriminatedVariant } from '../DiscriminatedSettingsForm.tsx';

type EmailFormValues = z.infer<typeof adminSettingsEmailUpdateSchema>;
type MailMode = EmailFormValues['type'];

export const emailEmptyFormValues: EmailFormValues = { type: 'none' };

export const emailToFormValues = (mode: z.infer<typeof adminSettingsEmailSchema>): Partial<EmailFormValues> =>
  mode.type === 'smtp'
    ? { ...mode, username: null, clearUsername: false, password: null, clearPassword: false }
    : { ...mode };

export const emailFormValuesToPayload = (values: EmailFormValues): EmailFormValues => {
  if (values.type !== 'smtp') {
    return values;
  }

  const { clearUsername, clearPassword, ...smtp } = values;
  return {
    ...smtp,
    username: secretPatch(smtp.username, clearUsername),
    password: secretPatch(smtp.password, clearPassword),
  };
};

export function useEmailModeVariants({
  usernameKept = false,
  passwordKept = false,
}: { usernameKept?: boolean; passwordKept?: boolean } = {}): Partial<
  Record<MailMode, DiscriminatedVariant<EmailFormValues>>
> {
  const { t } = useTranslations();

  const fromFields: FieldDef<EmailFormValues>[] = [
    { type: 'text', name: 'fromAddress', label: t('common.form.fromAddress', {}), required: true },
    { type: 'text', name: 'fromName', label: t('common.form.fromName', {}) },
  ];

  return {
    smtp: {
      formId: 'admin.settings.email.smtp',
      defaults: {
        host: '',
        port: 587,
        username: null,
        clearUsername: false,
        password: null,
        clearPassword: false,
        tlsMode: 'start_tls',
        skipCertValidation: false,
        heloDomain: null,
        fromAddress: '',
        fromName: null,
      },
      fields: [
        { type: 'text', name: 'host', label: t('common.form.host', {}), required: true },
        { type: 'number', name: 'port', label: t('common.form.port', {}), required: true, props: { min: 0 } },
        {
          type: 'select',
          name: 'tlsMode',
          label: t('pages.admin.settings.tabs.mail.page.smtp.form.tlsMode', {}),
          required: true,
          options: [
            { value: 'none', label: t('pages.admin.settings.tabs.mail.page.enum.tlsMode.none', {}) },
            { value: 'start_tls', label: t('pages.admin.settings.tabs.mail.page.enum.tlsMode.startTls', {}) },
            { value: 'implicit_tls', label: t('pages.admin.settings.tabs.mail.page.enum.tlsMode.implicitTls', {}) },
          ],
        },
        {
          type: 'switch',
          name: 'skipCertValidation',
          label: t('pages.admin.settings.tabs.mail.page.smtp.form.skipCertValidation', {}),
        },
        {
          type: 'text',
          name: 'heloDomain',
          label: t('pages.admin.settings.tabs.mail.page.smtp.form.heloDomain', {}),
          description: t('pages.admin.settings.tabs.mail.page.smtp.form.heloDomainDescription', {}),
        },
        {
          type: 'secret',
          kind: 'text',
          name: 'username',
          label: t('common.form.username', {}),
          stored: usernameKept,
          clearName: 'clearUsername',
          props: ignorePasswordManagerProps,
        },
        {
          type: 'secret',
          name: 'password',
          label: t('common.form.password', {}),
          stored: passwordKept,
          clearName: 'clearPassword',
        },
        ...fromFields,
      ],
    },
    sendmail: {
      formId: 'admin.settings.email.sendmail',
      defaults: { command: 'sendmail', fromAddress: '', fromName: null },
      fields: [{ type: 'text', name: 'command', label: t('common.form.command', {}), colSpan: 'full' }, ...fromFields],
    },
    filesystem: {
      formId: 'admin.settings.email.file',
      defaults: { path: '', fromAddress: '', fromName: null },
      fields: [
        { type: 'text', name: 'path', label: t('common.form.path', {}), required: true, colSpan: 'full' },
        ...fromFields,
      ],
    },
  };
}
