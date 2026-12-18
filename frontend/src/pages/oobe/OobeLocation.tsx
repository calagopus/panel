import { faAddressCard, faChevronLeft, faFloppyDisk, faRainbow } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo, useState } from 'react';
import { countryFlagCodes } from 'virtual:country-flags';
import { z } from 'zod';
import createBackupConfiguration from '@/api/admin/backup-configurations/createBackupConfiguration.ts';
import updateBackupConfiguration from '@/api/admin/backup-configurations/updateBackupConfiguration.ts';
import createLocation from '@/api/admin/locations/createLocation.ts';
import updateLocation from '@/api/admin/locations/updateLocation.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import AlertError from '@/elements/alerts/AlertError.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Select from '@/elements/input/Select.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { backupDiskLabelMapping } from '@/lib/enums.ts';
import { sameUrlOrigin } from '@/lib/network/url.ts';
import {
  adminBackupConfigurationKopiaUpdateSchema,
  adminBackupConfigurationPbsUpdateSchema,
  adminBackupConfigurationResticUpdateSchema,
  adminBackupConfigurationS3UpdateSchema,
} from '@/lib/schemas/admin/backupConfigurations.ts';
import { oobeLocationSchema } from '@/lib/schemas/oobe.ts';
import { blankSecrets, storedSecretsKept } from '@/lib/secrets.ts';
import {
  backupConfigurationPbsEmptyFormValues,
  backupConfigurationPbsFormValuesToPayload,
  backupConfigurationProviderSchemas,
} from '@/pages/admin/backup-configurations/backupConfigurationFormValues.tsx';
import BackupKopia from '@/pages/admin/backup-configurations/forms/BackupKopia.tsx';
import BackupPBS from '@/pages/admin/backup-configurations/forms/BackupPBS.tsx';
import BackupRestic from '@/pages/admin/backup-configurations/forms/BackupRestic.tsx';
import BackupS3 from '@/pages/admin/backup-configurations/forms/BackupS3.tsx';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { OobeComponentProps } from '@/routers/OobeRouter.tsx';

export default function OobeLocation({ onNext, onBack, canGoBack, skipFrom, data }: OobeComponentProps) {
  const { t, language } = useTranslations();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdBackupConfigUuid, setCreatedBackupConfigUuid] = useState<string | null>(null);

  const existingLocation = data.locations[0];
  const existingBackupConfig = data.locationBackupConfiguration;
  const isEdit = !!existingLocation;

  const storedConfigs = existingBackupConfig?.backupConfigs;
  const providerSchemas = useMemo(() => backupConfigurationProviderSchemas(storedConfigs), [storedConfigs]);

  const form = useForm<z.infer<typeof oobeLocationSchema>>({
    initialValues: {
      locationName: existingLocation?.name ?? '',
      locationFlag: existingLocation?.flag ?? null,
      backupName: existingBackupConfig?.name ?? '',
      backupDisk: existingBackupConfig?.backupDisk ?? 'local',
    },
    ...liveValidation,
    validate: zod4Resolver(oobeLocationSchema),
  });

  const backupConfigS3Form = useForm<z.infer<typeof adminBackupConfigurationS3UpdateSchema>>({
    initialValues: existingBackupConfig?.backupConfigs?.s3
      ? { ...existingBackupConfig.backupConfigs.s3, accessKey: null, secretKey: null }
      : {
          accessKey: null,
          secretKey: null,
          bucket: '',
          region: '',
          endpoint: '',
          pathStyle: true,
          compressionType: 'zstd',
          partSize: 0,
        },
    ...liveValidation,
    validate: zod4Resolver(providerSchemas.s3),
  });

  const backupConfigResticForm = useForm<z.infer<typeof adminBackupConfigurationResticUpdateSchema>>({
    initialValues: existingBackupConfig?.backupConfigs?.restic
      ? {
          ...existingBackupConfig.backupConfigs.restic,
          environment: blankSecrets(existingBackupConfig.backupConfigs.restic.environment),
        }
      : {
          repository: '',
          retryLockSeconds: 0,
          environment: {},
          pruneJobs: [],
        },
    ...liveValidation,
    validate: zod4Resolver(providerSchemas.restic),
  });

  const backupConfigPbsForm = useForm<z.infer<typeof adminBackupConfigurationPbsUpdateSchema>>({
    initialValues: existingBackupConfig?.backupConfigs?.pbs
      ? {
          ...existingBackupConfig.backupConfigs.pbs,
          namespace: existingBackupConfig.backupConfigs.pbs.namespace ?? '',
          fingerprint: existingBackupConfig.backupConfigs.pbs.fingerprint ?? '',
          backupIdPrefix: existingBackupConfig.backupConfigs.pbs.backupIdPrefix ?? '',
          tokenSecret: null,
          encryptionKey: null,
          clearEncryptionKey: false,
          encryptionPassword: null,
          clearEncryptionPassword: false,
        }
      : backupConfigurationPbsEmptyFormValues,
    ...liveValidation,
    validate: zod4Resolver(providerSchemas.pbs),
  });

  const backupConfigKopiaForm = useForm<z.infer<typeof adminBackupConfigurationKopiaUpdateSchema>>({
    initialValues: existingBackupConfig?.backupConfigs?.kopia
      ? {
          ...existingBackupConfig.backupConfigs.kopia,
          fingerprint: existingBackupConfig.backupConfigs.kopia.fingerprint ?? '',
          password: null,
          tags: existingBackupConfig.backupConfigs.kopia.tags ?? {},
        }
      : {
          url: '',
          username: '',
          password: null,
          fingerprint: '',
          tags: {},
        },
    ...liveValidation,
    validate: zod4Resolver(providerSchemas.kopia),
  });

  const providerValid: Partial<Record<z.infer<typeof oobeLocationSchema>['backupDisk'], boolean>> = {
    s3: backupConfigS3Form.isValid(),
    restic: backupConfigResticForm.isValid(),
    'proxmox-backup-server': backupConfigPbsForm.isValid(),
    kopia: backupConfigKopiaForm.isValid(),
  };
  const isFormValid = form.isValid() && providerValid[form.values.backupDisk] !== false;

  const onSubmit = async () => {
    setLoading(true);

    try {
      const backupConfigs = {
        s3:
          form.values.backupDisk === 's3'
            ? adminBackupConfigurationS3UpdateSchema.parse(backupConfigS3Form.values)
            : null,
        restic:
          form.values.backupDisk === 'restic'
            ? adminBackupConfigurationResticUpdateSchema.parse(backupConfigResticForm.values)
            : null,
        pbs:
          form.values.backupDisk === 'proxmox-backup-server'
            ? backupConfigurationPbsFormValuesToPayload(
                adminBackupConfigurationPbsUpdateSchema.parse(backupConfigPbsForm.values),
              )
            : null,
        kopia:
          form.values.backupDisk === 'kopia'
            ? adminBackupConfigurationKopiaUpdateSchema.parse(backupConfigKopiaForm.values)
            : null,
      };

      let backupConfigUuid: string;
      if (existingBackupConfig) {
        await updateBackupConfiguration(existingBackupConfig.uuid, {
          name: form.values.backupName,
          description: existingBackupConfig.description,
          maintenanceEnabled: existingBackupConfig.maintenanceEnabled,
          shared: existingBackupConfig.shared,
          backupDisk: form.values.backupDisk,
          backupConfigs,
        });
        backupConfigUuid = existingBackupConfig.uuid;
      } else {
        const backupConfigData = {
          name: form.values.backupName,
          description: null,
          maintenanceEnabled: false,
          shared:
            form.values.backupDisk === 's3' ||
            form.values.backupDisk === 'restic' ||
            form.values.backupDisk === 'proxmox-backup-server' ||
            form.values.backupDisk === 'kopia',
          backupDisk: form.values.backupDisk,
          backupConfigs,
        };

        if (createdBackupConfigUuid) {
          await updateBackupConfiguration(createdBackupConfigUuid, backupConfigData);
          backupConfigUuid = createdBackupConfigUuid;
        } else {
          const backupConfig = await createBackupConfiguration(backupConfigData);
          setCreatedBackupConfigUuid(backupConfig.uuid);
          backupConfigUuid = backupConfig.uuid;
        }
      }

      if (isEdit) {
        await updateLocation(existingLocation.uuid, {
          name: form.values.locationName,
          description: existingLocation.description,
          flag: form.values.locationFlag,
          backupConfigurationUuid: backupConfigUuid,
        });
      } else {
        await createLocation({
          name: form.values.locationName,
          description: null,
          flag: form.values.locationFlag,
          backupConfigurationUuid: backupConfigUuid,
        });
      }

      await data.refetch();
      onNext();
    } catch (msg) {
      setError(httpErrorToHuman(msg));
    }
    setLoading(false);
  };

  return (
    <Stack gap='lg'>
      <Title order={2}>{t('pages.oobe.location.title', {})}</Title>

      {error && <AlertError error={error} setError={setError} />}

      <form onSubmit={form.onSubmit(() => onSubmit())}>
        <Stack gap='xl'>
          <div className='flex flex-col gap-4'>
            <div className='flex flex-col md:flex-row gap-4'>
              <TextInput
                label={t('pages.oobe.location.form.locationName', {})}
                placeholder={t('pages.oobe.location.form.locationNamePlaceholder', {})}
                leftSection={<FontAwesomeIcon icon={faAddressCard} size='sm' />}
                required
                className='flex-1'
                {...form.getInputProps('locationName')}
              />
              <Select
                label={t('pages.oobe.location.form.locationFlag', {})}
                placeholder={t('pages.oobe.location.form.locationFlagPlaceholder', {})}
                renderOption={({ option }) => (
                  <div className='flex items-center gap-2'>
                    <img
                      src={`/flags/${option.value}.svg`}
                      alt={option.label}
                      className='w-4 h-4 rounded-md shrink-0'
                    />
                    <span className='truncate'>{option.label}</span>
                  </div>
                )}
                data={countryFlagCodes.map((countryCode) => {
                  const regionNames = new Intl.DisplayNames([language], { type: 'region' });

                  return {
                    label: regionNames.of(countryCode.toUpperCase()) || countryCode,
                    value: countryCode,
                  };
                })}
                clearable
                searchable
                {...form.getInputProps('locationFlag')}
              />
            </div>
            <div className='flex flex-col md:flex-row gap-4'>
              <TextInput
                label={t('pages.oobe.location.form.backupName', {})}
                placeholder={t('pages.oobe.location.form.backupNamePlaceholder', {})}
                leftSection={<FontAwesomeIcon icon={faRainbow} size='sm' />}
                required
                className='flex-1'
                {...form.getInputProps('backupName')}
              />
              <Select
                withAsterisk
                label={t('pages.oobe.location.form.backupDisk', {})}
                placeholder={t('pages.oobe.location.form.backupDiskPlaceholder', {})}
                leftSection={<FontAwesomeIcon icon={faFloppyDisk} size='sm' />}
                data={Object.entries(backupDiskLabelMapping).map(([value, label]) => ({
                  value,
                  label,
                }))}
                {...form.getInputProps('backupDisk')}
              />
            </div>
            {form.values.backupDisk === 's3' ? (
              <BackupS3
                form={backupConfigS3Form}
                secretKept={storedSecretsKept(existingBackupConfig?.backupConfigs?.s3, backupConfigS3Form.values, {
                  endpoint: sameUrlOrigin,
                })}
              />
            ) : null}
            {form.values.backupDisk === 'restic' ? (
              <BackupRestic
                form={backupConfigResticForm}
                secretKept={storedSecretsKept(
                  existingBackupConfig?.backupConfigs?.restic,
                  backupConfigResticForm.values,
                  { repository: Object.is },
                )}
              />
            ) : null}
            {form.values.backupDisk === 'proxmox-backup-server' ? (
              <BackupPBS
                form={backupConfigPbsForm}
                secretKept={storedSecretsKept(existingBackupConfig?.backupConfigs?.pbs, backupConfigPbsForm.values, {
                  url: sameUrlOrigin,
                })}
                encryptionKeyKept={!!existingBackupConfig?.backupConfigs?.pbs?.encryptionKey}
                encryptionPasswordKept={!!existingBackupConfig?.backupConfigs?.pbs?.encryptionPassword}
              />
            ) : null}
            {form.values.backupDisk === 'kopia' ? (
              <BackupKopia
                form={backupConfigKopiaForm}
                secretKept={storedSecretsKept(
                  existingBackupConfig?.backupConfigs?.kopia,
                  backupConfigKopiaForm.values,
                  { url: sameUrlOrigin },
                )}
              />
            ) : null}
          </div>

          <Group justify='flex-end'>
            {!isEdit && (
              <Text size='xs' c='dimmed' className='flex-1' miw={200}>
                {t('pages.oobe.location.skipHint', {})}
              </Text>
            )}
            {canGoBack && (
              <Button variant='subtle' onClick={onBack} leftSection={<FontAwesomeIcon icon={faChevronLeft} />}>
                {t('common.button.back', {})}
              </Button>
            )}
            {!isEdit && (
              <Button variant='outline' onClick={() => skipFrom('location')}>
                {t('common.button.skip', {})}
              </Button>
            )}
            <Button type='submit' disabled={!isFormValid} loading={loading}>
              {isEdit ? t('common.button.save', {}) : t('pages.oobe.location.button.create', {})}
            </Button>
          </Group>
        </Stack>
      </form>
    </Stack>
  );
}
