import {
  faBan,
  faBriefcase,
  faCheck,
  faInfoCircle,
  faPencil,
  faRefresh,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useModalsStack } from '@mantine/core';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import deleteAdminApiKey from '@/api/admin/admin-api-keys/deleteAdminApiKey.ts';
import recreateAdminApiKey from '@/api/admin/admin-api-keys/recreateAdminApiKey.ts';
import updateAdminApiKey from '@/api/admin/admin-api-keys/updateAdminApiKey.ts';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import ContextMenuTableRow from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminApiKeySchema } from '@/lib/schemas/admin/adminApiKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { buildAdminApiKeyFilterSearch } from '@/plugins/useUserFilter.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminApiKeyCreateOrUpdateModal from './modals/AdminApiKeyCreateOrUpdateModal.tsx';
import AdminApiKeyTokenModal from './modals/AdminApiKeyTokenModal.tsx';

export default function AdminApiKeyRow({ adminApiKey }: { adminApiKey: z.infer<typeof adminApiKeySchema> }) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toastAction = useToastAction();
  const modals = useModalState<'edit' | 'delete'>();
  const stack = useModalsStack(['recreate', 'token']);

  const [recreatedToken, setRecreatedToken] = useState<string | null>(null);

  const canManage =
    !!user?.admin ||
    (!adminApiKey.unrestrictedAdmin &&
      adminApiKey.adminPermissions.every((permission) => user?.role?.adminPermissions.includes(permission)) &&
      adminApiKey.serverPermissions.every((permission) => user?.role?.serverPermissions.includes(permission)));

  const invalidate = [queryKeys.admin.adminApiKeys.all()];

  return (
    <>
      <AdminApiKeyCreateOrUpdateModal contextAdminApiKey={adminApiKey} {...modals.bind('edit')} />

      <Modal.Stack>
        <ConfirmationModal
          {...stack.register('recreate')}
          title={t('pages.admin.adminApiKeys.modal.recreateAdminApiKey.title', {})}
          confirm={t('common.button.recreate', {})}
          onConfirmed={async () => {
            const token = await toastAction(recreateAdminApiKey(adminApiKey.uuid), {
              success: t('pages.admin.adminApiKeys.modal.recreateAdminApiKey.toast.recreated', {}),
              invalidate,
            });
            setRecreatedToken(token);
            stack.open('token');
          }}
        >
          {t('pages.admin.adminApiKeys.modal.recreateAdminApiKey.content', { name: adminApiKey.name }).md()}
        </ConfirmationModal>
        <AdminApiKeyTokenModal
          {...stack.register('token')}
          token={recreatedToken}
          recreated
          onClose={() => {
            stack.closeAll();
            setRecreatedToken(null);
          }}
        />
      </Modal.Stack>

      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.admin.adminApiKeys.modal.deleteAdminApiKey.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          toastAction(deleteAdminApiKey(adminApiKey.uuid), {
            success: t('pages.admin.adminApiKeys.modal.deleteAdminApiKey.toast.deleted', {}),
            invalidate,
          }).then(modals.close)
        }
      >
        {t('common.modal.delete.content', { name: adminApiKey.name }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        items={[
          {
            type: 'action',
            icon: faPencil,
            label: t('common.button.edit', {}),
            onClick: () => modals.open('edit'),
            color: 'gray',
            canAccess: useAdminCan('admin-api-keys.update') && canManage,
          },
          {
            type: 'action',
            icon: adminApiKey.enabled ? faBan : faCheck,
            label: adminApiKey.enabled ? t('common.button.disable', {}) : t('common.button.enable', {}),
            onClick: () =>
              toastAction.safe(updateAdminApiKey(adminApiKey.uuid, { enabled: !adminApiKey.enabled }), {
                success: adminApiKey.enabled
                  ? t('pages.admin.adminApiKeys.toast.disabled', {})
                  : t('pages.admin.adminApiKeys.toast.enabled', {}),
                invalidate,
              }),
            color: adminApiKey.enabled ? 'red' : 'gray',
            canAccess: useAdminCan('admin-api-keys.update') && canManage,
          },
          {
            type: 'action',
            icon: faBriefcase,
            label: t('pages.admin.adminApiKeys.button.viewActivity', {}),
            onClick: () =>
              navigate({
                pathname: '/admin/activity',
                search: buildAdminApiKeyFilterSearch(new URLSearchParams(), adminApiKey.uuid),
              }),
            color: 'gray',
            canAccess: useAdminCan('activity.read'),
          },
          {
            type: 'action',
            icon: faRefresh,
            label: t('common.button.recreate', {}),
            onClick: () => stack.open('recreate'),
            color: 'red',
            canAccess: useAdminCan('admin-api-keys.recreate') && canManage,
          },
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.delete', {}),
            onClick: () => modals.open('delete'),
            color: 'red',
            canAccess: useAdminCan('admin-api-keys.delete') && canManage,
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.admin.adminApiKeys.adminApiKeyContextMenu}
        registryProps={{ adminApiKey }}
      >
        <TableData>
          <div className='flex flex-row items-center gap-2'>
            {adminApiKey.name}
            {adminApiKey.unrestrictedAdmin && (
              <Badge color='red' className='w-max!'>
                {t('pages.account.apiKeys.badge.unrestrictedAdmin', {})}
              </Badge>
            )}
          </div>
        </TableData>

        <TableData>
          <div className='flex flex-row items-center gap-2'>
            <CopyOnClick content={adminApiKey.keyStart}>
              <Code>{adminApiKey.keyStart}...</Code>
            </CopyOnClick>
            <Tooltip label={t('pages.account.apiKeys.tooltip.keyStartOnly', {})}>
              <FontAwesomeIcon size='sm' icon={faInfoCircle} className='shrink-0' />
            </Tooltip>
          </div>
        </TableData>

        <TableData>
          {adminApiKey.serverPermissions.length} / {adminApiKey.adminPermissions.length}
        </TableData>

        <TableData>
          <Badge className='w-max!' color={adminApiKey.enabled ? 'green' : 'red'}>
            {adminApiKey.enabled ? t('common.badge.enabled', {}) : t('common.badge.disabled', {})}
          </Badge>
        </TableData>

        <TableData>{adminApiKey.creator ? adminApiKey.creator.username : t('common.na', {})}</TableData>

        <TableData>
          <FormattedTimestamp timestamp={adminApiKey.lastUsed} showNA />
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={adminApiKey.expires} showNA />
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={adminApiKey.created} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
