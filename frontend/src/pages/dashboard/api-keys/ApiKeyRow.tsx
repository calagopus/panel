import {
  faBan,
  faCheck,
  faClone,
  faCopy,
  faInfoCircle,
  faPencil,
  faRefresh,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useModalsStack } from '@mantine/core';
import { useState } from 'react';
import { z } from 'zod';
import deleteApiKey from '@/api/me/api-keys/deleteApiKey.ts';
import duplicateApiKey from '@/api/me/api-keys/duplicateApiKey.ts';
import recreateApiKey from '@/api/me/api-keys/recreateApiKey.ts';
import updateApiKey from '@/api/me/api-keys/updateApiKey.ts';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import { handleRawCopyToClipboard } from '@/lib/clipboard/copy.ts';
import { duplicateName } from '@/lib/format/duplicateName.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userApiKeySchema } from '@/lib/schemas/user/apiKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import ApiKeyCreateOrUpdateModal from './modals/ApiKeyCreateOrUpdateModal.tsx';
import ApiKeyTokenModal from './modals/ApiKeyTokenModal.tsx';

const nameSchema = userApiKeySchema.shape.name;

interface ApiKeyRowProps extends SelectableRowProps {
  apiKey: z.infer<typeof userApiKeySchema>;
  atLimit?: boolean;
}

export default function ApiKeyRow({ apiKey, atLimit = false, ...rowProps }: ApiKeyRowProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const toastAction = useToastAction();
  const modals = useModalState<'edit' | 'delete'>();
  const stack = useModalsStack(['duplicate', 'recreate', 'token']);

  const [shownToken, setShownToken] = useState<{ token: string; recreated: boolean } | null>(null);

  const invalidate = [queryKeys.user.apiKeys.all()];

  return (
    <>
      <ApiKeyCreateOrUpdateModal contextApiKey={apiKey} {...modals.bind('edit')} />

      <Modal.Stack>
        <NameFormModal
          {...stack.register('duplicate')}
          title={t('pages.account.apiKeys.modal.duplicateApiKey.title', {})}
          label={t('common.form.newName', {})}
          submitLabel={t('common.button.duplicate', {})}
          initialName={duplicateName(apiKey.name, nameSchema.maxLength ?? undefined)}
          schema={nameSchema}
          onSubmit={async (name) => {
            const { key } = await toastAction(duplicateApiKey(apiKey.uuid, name), {
              success: t('pages.account.apiKeys.modal.duplicateApiKey.toast.duplicated', {}),
              invalidate,
            });
            setShownToken({ token: key, recreated: false });
            stack.open('token');
          }}
        />

        <ApiKeyTokenModal
          token={shownToken?.token ?? null}
          recreated={shownToken?.recreated}
          {...stack.register('token')}
          onClose={() => {
            stack.closeAll();
            setShownToken(null);
          }}
        />

        <ConfirmationModal
          {...stack.register('recreate')}
          title={t('pages.account.apiKeys.modal.recreateApiKey.title', {})}
          confirm={t('common.button.recreate', {})}
          onConfirmed={async () => {
            const token = await toastAction(recreateApiKey(apiKey.uuid), {
              success: t('pages.account.apiKeys.modal.recreateApiKey.toast.recreated', {}),
              invalidate,
            });
            setShownToken({ token, recreated: true });
            stack.open('token');
          }}
        >
          {t('pages.account.apiKeys.modal.recreateApiKey.content', { name: apiKey.name }).md()}
        </ConfirmationModal>
      </Modal.Stack>

      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.account.apiKeys.modal.deleteApiKey.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          toastAction(deleteApiKey(apiKey.uuid), {
            success: t('pages.account.apiKeys.modal.deleteApiKey.toast.removed', {}),
            invalidate,
          }).then(modals.close)
        }
      >
        {t('common.modal.deleteFromAccount.content', { name: apiKey.name }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        {...rowProps}
        selectionId={apiKey.uuid}
        items={[
          {
            type: 'action',
            icon: faCopy,
            label: t('pages.account.apiKeys.button.copyUuid', {}),
            onClick: () => handleRawCopyToClipboard(apiKey.uuid, addToast),
            color: 'gray',
          },
          {
            type: 'action',
            icon: faPencil,
            label: t('common.button.edit', {}),
            onClick: () => modals.open('edit'),
            color: 'gray',
          },
          {
            type: 'action',
            icon: faClone,
            label: t('common.button.duplicate', {}),
            onClick: () => stack.open('duplicate'),
            disabled: atLimit,
            color: 'gray',
          },
          {
            type: 'action',
            icon: apiKey.enabled ? faBan : faCheck,
            label: apiKey.enabled ? t('common.button.disable', {}) : t('common.button.enable', {}),
            onClick: () =>
              toastAction.safe(updateApiKey(apiKey.uuid, { enabled: !apiKey.enabled }), {
                success: apiKey.enabled
                  ? t('pages.account.apiKeys.toast.disabled', {})
                  : t('pages.account.apiKeys.toast.enabled', {}),
                invalidate,
              }),
            color: apiKey.enabled ? 'red' : 'gray',
          },
          {
            type: 'action',
            icon: faRefresh,
            label: t('common.button.recreate', {}),
            onClick: () => stack.open('recreate'),
            color: 'red',
          },
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.remove', {}),
            onClick: () => modals.open('delete'),
            color: 'red',
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.apiKeys.apiKeyContextMenu}
        registryProps={{ apiKey }}
      >
        <TableData>
          <div className='flex flex-row items-center gap-2'>
            {apiKey.name}
            {apiKey.unrestrictedAdmin && (
              <Badge color='red' className='w-max!'>
                {t('pages.account.apiKeys.badge.unrestrictedAdmin', {})}
              </Badge>
            )}
          </div>
        </TableData>

        <TableData>
          <div className='flex flex-row items-center gap-2'>
            <CopyOnClick content={apiKey.keyStart}>
              <Code>{apiKey.keyStart}...</Code>
            </CopyOnClick>
            <Tooltip label={t('pages.account.apiKeys.tooltip.keyStartOnly', {})}>
              <FontAwesomeIcon size='sm' icon={faInfoCircle} className='shrink-0' />
            </Tooltip>
          </div>
        </TableData>

        <TableData>
          {apiKey.userPermissions.length} / {apiKey.serverPermissions.length} / {apiKey.adminPermissions.length}
        </TableData>

        <TableData>
          <Badge color={apiKey.enabled ? 'green' : 'red'}>
            {apiKey.enabled ? t('common.badge.enabled', {}) : t('common.badge.disabled', {})}
          </Badge>
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={apiKey.lastUsed} showNA />
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={apiKey.expires} showNA />
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={apiKey.created} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
