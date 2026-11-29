import { faUnlockKeyhole } from '@fortawesome/free-solid-svg-icons';
import { UseFormReturnType } from '@mantine/form';
import { z } from 'zod';
import CollapsibleSection from '@/elements/CollapsibleSection.tsx';
import { type FieldDef } from '@/elements/form-engine/index.ts';
import Select from '@/elements/input/Select.tsx';
import { databaseCredentialTypeLabelMapping, databaseTypeLabelMapping, mappingToSelectData } from '@/lib/enums.ts';
import { sameHost } from '@/lib/network/url.ts';
import {
  adminDatabaseCredentialsConnectionStringUpdateSchema,
  adminDatabaseCredentialsDetailsUpdateSchema,
  adminDatabaseCredentialsSchema,
  adminDatabaseCredentialsUpdateSchema,
  adminDatabaseHostSchema,
  adminDatabaseHostUpdateSchema,
} from '@/lib/schemas/admin/databaseHosts.ts';
import { storedSecretsKept } from '@/lib/secrets.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import CredentialConnectionString from './forms/CredentialConnectionString.tsx';
import CredentialDetails from './forms/CredentialDetails.tsx';

type DatabaseHostFormValues = z.infer<typeof adminDatabaseHostUpdateSchema>;
type DatabaseCredentials = z.infer<typeof adminDatabaseCredentialsSchema>;
type DatabaseCredentialsFormValues = z.infer<typeof adminDatabaseCredentialsUpdateSchema>;

export type AdminDatabaseCredentialType = z.infer<typeof adminDatabaseCredentialsUpdateSchema>['type'];

export const adminDatabaseCredentialsDefaults: Record<AdminDatabaseCredentialType, DatabaseCredentialsFormValues> = {
  connection_string: { type: 'connection_string', connectionString: null },
  details: { type: 'details', username: '', password: null, host: '', port: 3306 },
};

const credentialsToFormValues = (credentials: DatabaseCredentials): DatabaseCredentialsFormValues =>
  credentials.type === 'details'
    ? { ...credentials, password: null }
    : { type: 'connection_string', connectionString: null };

const credentialsForType = (
  type: AdminDatabaseCredentialType,
  stored?: DatabaseCredentials,
): DatabaseCredentialsFormValues =>
  stored?.type === type ? credentialsToFormValues(stored) : adminDatabaseCredentialsDefaults[type];

export const databaseHostEmptyFormValues: DatabaseHostFormValues = {
  name: '',
  type: 'mysql',
  deploymentEnabled: true,
  maintenanceEnabled: false,
  publicHost: null,
  publicPort: null,
  credentials: undefined,
};

export const databaseHostToFormValues = (
  databaseHost: z.infer<typeof adminDatabaseHostSchema>,
): Partial<DatabaseHostFormValues> => ({
  name: databaseHost.name,
  type: databaseHost.type,
  deploymentEnabled: databaseHost.deploymentEnabled,
  maintenanceEnabled: databaseHost.maintenanceEnabled,
  publicHost: databaseHost.publicHost,
  publicPort: databaseHost.publicPort,
  credentials: undefined,
});

export function useDatabaseHostFormFields(
  contextDatabaseHost?: z.infer<typeof adminDatabaseHostSchema>,
): FieldDef<DatabaseHostFormValues>[] {
  const { t } = useTranslations();

  return [
    { type: 'text', name: 'name', label: t('common.form.name', {}), required: true },
    {
      type: 'select',
      name: 'type',
      label: t('common.form.type', {}),
      required: true,
      options: Object.entries(databaseTypeLabelMapping).map(([value, label]) => ({ value, label })),
      props: { disabled: !!contextDatabaseHost },
    },
    { type: 'text', name: 'publicHost', label: t('pages.admin.databaseHosts.tabs.general.page.form.publicHost', {}) },
    {
      type: 'number',
      name: 'publicPort',
      label: t('pages.admin.databaseHosts.tabs.general.page.form.publicPort', {}),
    },
    {
      type: 'custom',
      name: 'credentials',
      colSpan: 'full',
      render: (f) => (
        <CollapsibleSection
          icon={faUnlockKeyhole}
          enabled={!!f.values.credentials}
          onToggle={(enabled) =>
            f.setValues({
              credentials: enabled
                ? credentialsForType(
                    contextDatabaseHost?.credentials.type ?? 'connection_string',
                    contextDatabaseHost?.credentials,
                  )
                : undefined,
            })
          }
          title={t('pages.admin.databaseHosts.tabs.general.page.form.connectionCredentials', {})}
        >
          <Select
            withAsterisk
            label={t('pages.admin.databaseHosts.tabs.general.page.form.credentialType', {})}
            data={mappingToSelectData(databaseCredentialTypeLabelMapping)}
            key={f.key('credentials.type')}
            {...f.getInputProps('credentials.type')}
            onChange={(value) => {
              if (value && value !== f.values.credentials?.type) {
                f.setValues({
                  credentials: credentialsForType(
                    value as AdminDatabaseCredentialType,
                    contextDatabaseHost?.credentials,
                  ),
                });
              }
            }}
          />

          {f.values.credentials?.type === 'connection_string' ? (
            <CredentialConnectionString
              form={
                f as UseFormReturnType<{
                  credentials: z.infer<typeof adminDatabaseCredentialsConnectionStringUpdateSchema>;
                }>
              }
              secretKept={storedSecretsKept(contextDatabaseHost?.credentials, f.values.credentials, {
                host: sameHost,
                port: Object.is,
              })}
            />
          ) : f.values.credentials?.type === 'details' ? (
            <CredentialDetails
              form={
                f as UseFormReturnType<{
                  credentials: z.infer<typeof adminDatabaseCredentialsDetailsUpdateSchema>;
                }>
              }
              secretKept={storedSecretsKept(contextDatabaseHost?.credentials, f.values.credentials, {
                host: sameHost,
                port: Object.is,
              })}
            />
          ) : null}
        </CollapsibleSection>
      ),
    },
    { type: 'switch', name: 'deploymentEnabled', label: t('common.form.deploymentEnabled', {}) },
    { type: 'switch', name: 'maintenanceEnabled', label: t('common.form.maintenanceEnabled', {}) },
  ];
}
