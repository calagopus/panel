import { faExclamationTriangle, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import getSecurityKeys from '@/api/me/security-keys/getSecurityKeys.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardSecurityKeyTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useUnfilteredTotal } from '@/plugins/resource/useUnfilteredTotal.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import SecurityKeyCreateModal from './modals/SecurityKeyCreateModal.tsx';
import SecurityKeyRow from './SecurityKeyRow.tsx';

export default function DashboardSecurityKeys() {
  const { t } = useTranslations();
  const webauthnEnabled = useGlobalStore((state) => state.settings.webauthn?.enabled !== false);
  const modals = useModalState<'create'>();

  const {
    data: securityKeys,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.securityKeys.all(),
    fetcher: getSecurityKeys,
  });

  const total = useUnfilteredTotal(queryKeys.user.securityKeys.all(), getSecurityKeys) ?? securityKeys?.total;
  const limit = useAccountLimit({
    setting: 'maxSecurityKeyCount',
    total,
    itemKey: 'securityKey',
  });

  const createBlockedReason = !webauthnEnabled
    ? t('pages.account.securityKeys.tooltip.disabled', {})
    : limit.atLimit
      ? limit.tooltip
      : !window.navigator.credentials
        ? t('pages.account.securityKeys.tooltip.secureContextRequired', {})
        : null;

  return (
    <AccountContentContainer
      title={t('pages.account.securityKeys.title', {})}
      subtitle={limit.subtitle}
      {...searchProps}
      contentRight={
        <ConditionalTooltip label={createBlockedReason} enabled={!!createBlockedReason}>
          <Button
            onClick={() => modals.open('create')}
            disabled={!!createBlockedReason}
            color='blue'
            leftSection={<FontAwesomeIcon icon={faPlus} />}
          >
            {t('common.button.create', {})}
          </Button>
        </ConditionalTooltip>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.securityKeys.container}
    >
      <SecurityKeyCreateModal {...modals.bind('create')} />

      {!webauthnEnabled && (
        <Alert icon={faExclamationTriangle} color='yellow' title={t('common.alert.warning', {})} className='mb-4'>
          {t('pages.account.securityKeys.alert.disabled', {})}
        </Alert>
      )}

      <Table columns={dashboardSecurityKeyTableColumns()} {...tableProps}>
        {securityKeys?.data.map((key) => (
          <SecurityKeyRow key={key.uuid} securityKey={key} total={total ?? securityKeys.total} />
        ))}
      </Table>
    </AccountContentContainer>
  );
}
