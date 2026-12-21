import { faExclamationTriangle, faEye, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { dump, load } from 'js-yaml';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import getDatabaseAgentHostConfig from '@/api/admin/database-agent-hosts/getDatabaseAgentHostConfig.ts';
import getDatabaseAgentHostToken from '@/api/admin/database-agent-hosts/getDatabaseAgentHostToken.ts';
import testDatabaseAgentHost from '@/api/admin/database-agent-hosts/testDatabaseAgentHost.ts';
import updateDatabaseAgentHostConfig from '@/api/admin/database-agent-hosts/updateDatabaseAgentHostConfig.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import LiveYamlConfigSection from '@/elements/admin/LiveYamlConfigSection.tsx';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import {
  DATABASE_AGENT_DEFAULT_PORT,
  getDatabaseAgentHostConfiguration,
  getDatabaseAgentHostConfigurationCommand,
} from '@/lib/domain/databaseAgentHost.ts';
import { findChangedLockedPaths } from '@/lib/lockedConfigPaths.ts';
import { getUrlConnectPort, getUrlPortOr, urlIsMissingPort } from '@/lib/network/url.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminDatabaseAgentHostSchema } from '@/lib/schemas/admin/databaseAgentHosts.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DatabaseAgentHostInitialSetupSection, { VerifyResult } from './DatabaseAgentHostInitialSetupSection.tsx';

export default function AdminDatabaseAgentHostConfiguration({
  databaseAgentHost,
}: {
  databaseAgentHost: z.infer<typeof adminDatabaseAgentHostSchema>;
}) {
  const { t } = useTranslations();
  const { addToast } = useToast();

  const canReadToken = useAdminCan('database-agent-hosts.read-token');
  const canUpdate = useAdminCan('database-agent-hosts.update');

  const [apiPort, setApiPort] = useState(() => getUrlPortOr(databaseAgentHost.url, DATABASE_AGENT_DEFAULT_PORT));
  const {
    data: hostToken,
    loading: hostTokenLoading,
    error: hostTokenError,
    refetch: refetchHostToken,
  } = useResource({
    queryKey: queryKeys.admin.databaseAgentHosts.token(databaseAgentHost.uuid),
    queryFn: useCallback(() => getDatabaseAgentHostToken(databaseAgentHost.uuid), [databaseAgentHost.uuid]),
    enabled: canReadToken,
  });

  const connectPort = getUrlConnectPort(databaseAgentHost.url);
  const portMismatch = connectPort !== null && connectPort !== apiPort;

  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

  const doVerify = () => {
    setVerifying(true);
    setVerifyResult(null);

    testDatabaseAgentHost(databaseAgentHost.uuid)
      .then(() => setVerifyResult({ ok: true }))
      .catch((err) => setVerifyResult({ ok: false, error: httpErrorToHuman(err) }))
      .finally(() => setVerifying(false));
  };

  const configurationParams = useMemo(() => {
    if (!hostToken) {
      return null;
    }

    return { token: hostToken, apiPort };
  }, [hostToken, apiPort]);

  const hostConfiguration = useMemo(
    () => (configurationParams ? getDatabaseAgentHostConfiguration(configurationParams) : null),
    [configurationParams],
  );
  const command = useMemo(
    () => (configurationParams ? getDatabaseAgentHostConfigurationCommand(configurationParams) : null),
    [configurationParams],
  );

  const [revealed, setRevealed] = useState(false);
  const [yaml, setYaml] = useState<string | null>(null);
  const [liveConfig, setLiveConfig] = useState<Awaited<ReturnType<typeof getDatabaseAgentHostConfig>> | null>(null);
  const [liveConfigError, setLiveConfigError] = useState<string | null>(null);
  const [liveConfigAttempt, setLiveConfigAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stale = false;
    setLiveConfig(null);
    setYaml(null);
    setLiveConfigError(null);

    getDatabaseAgentHostConfig(databaseAgentHost.uuid)
      .then((result) => {
        if (stale) return;

        setLiveConfig(result);
        setYaml(dump(result.config, { lineWidth: -1 }));
      })
      .catch((err) => {
        if (!stale) setLiveConfigError(httpErrorToHuman(err));
      });

    return () => {
      stale = true;
    };
  }, [databaseAgentHost.uuid, liveConfigAttempt]);

  const doSave = () => {
    if (!canUpdate || !liveConfig || yaml === null || liveConfigError !== null) return;

    let parsed: object;
    try {
      parsed = load(yaml) as object;
    } catch (err) {
      addToast(
        t('common.toast.invalidYaml', {
          error: (err as Error).message,
        }),
        'error',
      );
      return;
    }

    const ignoredPaths = findChangedLockedPaths(liveConfig.lockedPaths, liveConfig.config, parsed);

    setSaving(true);
    updateDatabaseAgentHostConfig(databaseAgentHost.uuid, parsed)
      .then((applied) => {
        if (!applied) {
          addToast(
            t('pages.admin.databaseAgentHosts.tabs.configuration.page.toast.submittedNotApplied', {}),
            'warning',
          );
        } else if (ignoredPaths.length > 0) {
          addToast(t('elements.lockedConfigPaths.toast.ignored', { paths: ignoredPaths.join(', ') }), 'warning');
        } else {
          addToast(t('pages.admin.databaseAgentHosts.tabs.configuration.page.toast.applied', {}), 'success');
        }
      })
      .catch((err) => {
        addToast(httpErrorToHuman(err), 'error');
      })
      .finally(() => setSaving(false));
  };

  const urlMissingPortHint = urlIsMissingPort(databaseAgentHost.url)
    ? t('pages.admin.databaseAgentHosts.tabs.general.page.alert.urlMissingPort', {
        port: String(connectPort ?? 443),
        agentPort: String(DATABASE_AGENT_DEFAULT_PORT),
      }).md()
    : null;

  return (
    <AdminSubContentContainer
      title={t('pages.admin.databaseAgentHosts.tabs.configuration.page.title', {})}
      titleOrder={2}
      registry={
        window.extensionContext.extensionRegistry.pages.admin.databaseAgentHosts.view.configuration.subContainer
      }
      registryProps={{ databaseAgentHost }}
    >
      {!revealed ? (
        <Stack>
          <Alert color='yellow' icon={faExclamationTriangle}>
            {t('pages.admin.databaseAgentHosts.tabs.configuration.page.alert.tokenWarning', {})}
          </Alert>
          <div>
            <Button onClick={() => setRevealed(true)}>
              <Group gap='xs'>
                <FontAwesomeIcon icon={faEye} />
                {t('pages.admin.databaseAgentHosts.tabs.configuration.page.button.reveal', {})}
              </Group>
            </Button>
          </div>
        </Stack>
      ) : (
        <Stack gap='xl'>
          <AdminCan action='database-agent-hosts.read-token'>
            <DatabaseAgentHostInitialSetupSection
              apiPort={apiPort}
              setApiPort={setApiPort}
              connectPort={connectPort}
              portMismatch={portMismatch}
              hostConfiguration={hostConfiguration}
              command={command}
              tokenError={hostTokenError ? httpErrorToHuman(hostTokenError) : null}
              tokenLoading={hostTokenLoading}
              onTokenRetry={refetchHostToken}
              verifying={verifying}
              verifyResult={verifyResult}
              onVerify={doVerify}
              urlMissingPortHint={urlMissingPortHint}
            />

            <Divider />
          </AdminCan>

          <LiveYamlConfigSection
            title={t('pages.admin.databaseAgentHosts.tabs.configuration.page.section.liveConfiguration', {})}
            saveLabel={t('pages.admin.databaseAgentHosts.tabs.configuration.page.button.save', {})}
            updateAction='database-agent-hosts.update'
            yaml={yaml}
            lockedPaths={liveConfig?.lockedPaths ?? []}
            secretPaths={liveConfig?.secretPaths ?? []}
            onYamlChange={setYaml}
            onSave={doSave}
            saving={saving}
            error={liveConfigError}
            errorText={
              liveConfigError
                ? t('pages.admin.databaseAgentHosts.tabs.configuration.page.alert.couldNotReach', {
                    error: liveConfigError,
                  })
                : null
            }
            errorExtra={
              <>
                {urlMissingPortHint}
                <div>
                  <Button
                    variant='default'
                    size='xs'
                    leftSection={<FontAwesomeIcon icon={faRotateRight} />}
                    onClick={() => setLiveConfigAttempt((attempt) => attempt + 1)}
                  >
                    {t('common.button.retry', {})}
                  </Button>
                </div>
              </>
            }
          />
        </Stack>
      )}
    </AdminSubContentContainer>
  );
}
