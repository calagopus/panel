import { ModalProps } from '@mantine/core';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getNodes from '@/api/admin/nodes/getNodes.ts';
import postTransfers, { transferAllocationMode } from '@/api/admin/nodes/servers/postTransfers.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { MAX_TRANSFER_MULTIPLEX_CHANNELS, NODE_AIO_UUID } from '@/lib/domain/node.ts';
import { compressionLevelLabelMapping, mappingToSelectData, transferArchiveFormatLabelMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminNodeRefSchema, adminNodeSchema } from '@/lib/schemas/admin/nodes.ts';
import { serverSelectorSchema, transferArchiveFormat } from '@/lib/schemas/generic.ts';
import { compressionLevel as compressionLevelEnum } from '@/lib/schemas/server/files.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function ServersTransferModal({
  contextNode,
  selector,
  count,
  clearSelected,
  ...props
}: ModalProps & {
  contextNode: z.infer<typeof adminNodeRefSchema>;
  selector: z.infer<typeof serverSelectorSchema>;
  count: number;
  clearSelected: () => void;
}) {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [openModal, setOpenModal] = useState<'confirm' | null>(null);
  const [selectedNodeUuid, setSelectedNodeUuid] = useState<string | null>(null);
  const [allocationMode, setAllocationMode] = useState<z.infer<typeof transferAllocationMode>>('preserve_ports');
  const [transferBackups, setTransferBackups] = useState(false);
  const [deleteSourceBackups, setDeleteSourceBackups] = useState(false);
  const [archiveFormat, setArchiveFormat] = useState<z.infer<typeof transferArchiveFormat>>('tar_zstd');
  const [compressionLevel, setCompressionLevel] = useState<z.infer<typeof compressionLevelEnum>>('good_speed');
  const [multiplexChannels, setMultiplexChannels] = useState<number | ''>(0);

  const nodes = useInfiniteSearchableResource<z.infer<typeof adminNodeSchema>>({
    queryKey: queryKeys.admin.nodes.all(),
    fetcher: (page, search) => getNodes(page, search),
  });

  const closeAll = () => {
    props.onClose();
    setOpenModal(null);
  };

  const doTransfer = async () => {
    await postTransfers(contextNode.uuid, {
      servers: selector,
      nodeUuid: selectedNodeUuid!,
      allocationMode,
      transferBackups,
      deleteSourceBackups,
      archiveFormat,
      compressionLevel,
      multiplexChannels: Number(multiplexChannels),
    })
      .then(({ affected }) => {
        addToast(
          t('pages.admin.nodes.tabs.servers.page.modal.transfer.toast.started', {
            servers: tItem('server', affected),
          }),
          'success',
        );
        clearSelected();
        closeAll();
        navigate(`/admin/nodes/${contextNode.uuid}/transfers`);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      });
  };

  return (
    <>
      <ConfirmationModal
        opened={openModal === 'confirm'}
        onClose={closeAll}
        title={t('pages.admin.nodes.tabs.servers.page.modal.transfer.confirm.title', {})}
        confirm={t('common.button.transfer', {})}
        onConfirmed={doTransfer}
      >
        {t('pages.admin.nodes.tabs.servers.page.modal.transfer.confirm.content', {
          items: tItem('server', count),
          from: contextNode.name,
          to: nodes.items.find((n) => n.uuid === selectedNodeUuid)?.name ?? '',
        }).md()}
      </ConfirmationModal>

      <Modal
        title={t('pages.admin.nodes.tabs.servers.page.modal.transfer.title', {})}
        {...props}
        opened={props.opened && !openModal}
      >
        <Stack>
          <Select
            withAsterisk
            label={t('common.form.node', {})}
            description={
              nodes.items.some((node) => node.uuid === NODE_AIO_UUID)
                ? t('pages.admin.nodes.tabs.servers.page.modal.transfer.tooltip.aioNotSupported', {})
                : undefined
            }
            value={selectedNodeUuid || ''}
            onChange={(value) => setSelectedNodeUuid(value)}
            data={nodes.items
              .filter((node) => node.uuid !== contextNode.uuid)
              .map((node) => ({
                label: node.name,
                value: node.uuid,
                disabled: node.uuid === NODE_AIO_UUID,
              }))}
            searchable
            searchValue={nodes.search}
            onSearchChange={nodes.setSearch}
            infiniteScroll={nodes.infiniteScroll}
            loading={nodes.loading}
          />

          <Select
            withAsterisk
            label={t('pages.admin.nodes.tabs.servers.page.modal.transfer.form.allocationMode', {})}
            value={allocationMode}
            onChange={(value) => setAllocationMode(value as z.infer<typeof transferAllocationMode>)}
            data={[
              {
                value: 'none',
                label: t('pages.admin.nodes.tabs.servers.page.modal.transfer.enum.allocationMode.none', {}),
              },
              {
                value: 'random_primary',
                label: t('pages.admin.nodes.tabs.servers.page.modal.transfer.enum.allocationMode.randomPrimary', {}),
              },
              {
                value: 'random_all',
                label: t('pages.admin.nodes.tabs.servers.page.modal.transfer.enum.allocationMode.randomAll', {}),
              },
              {
                value: 'preserve_ports',
                label: t('pages.admin.nodes.tabs.servers.page.modal.transfer.enum.allocationMode.preservePorts', {}),
              },
              {
                value: 'egg_config_deployment',
                label: t(
                  'pages.admin.nodes.tabs.servers.page.modal.transfer.enum.allocationMode.eggConfigDeployment',
                  {},
                ),
              },
              {
                value: 'egg_config_self_assign_range',
                label: t(
                  'pages.admin.nodes.tabs.servers.page.modal.transfer.enum.allocationMode.eggConfigSelfAssignRange',
                  {},
                ),
              },
            ]}
          />

          {(allocationMode === 'egg_config_deployment' || allocationMode === 'egg_config_self_assign_range') && (
            <Alert color='yellow'>
              {t('pages.admin.nodes.tabs.servers.page.modal.transfer.alert.eggConfigRequired', {})}
            </Alert>
          )}

          <Switch
            label={t('pages.admin.nodes.tabs.servers.page.modal.transfer.form.transferBackups', {})}
            description={t('pages.admin.nodes.tabs.servers.page.modal.transfer.form.transferBackupsDescription', {})}
            checked={transferBackups}
            onChange={(e) => setTransferBackups(e.target.checked)}
          />

          <Switch
            label={t('common.form.deleteSourceBackups', {})}
            description={t('common.form.deleteSourceBackupsDescription', {})}
            checked={deleteSourceBackups}
            onChange={(e) => setDeleteSourceBackups(e.target.checked)}
          />

          <Select
            withAsterisk
            label={t('common.form.archiveFormat', {})}
            value={archiveFormat}
            onChange={(value) => setArchiveFormat(value as z.infer<typeof transferArchiveFormat>)}
            data={Object.entries(transferArchiveFormatLabelMapping).map(([value, label]) => ({
              value,
              label,
            }))}
          />

          <Select
            withAsterisk
            label={t('common.form.compressionLevel', {})}
            value={compressionLevel}
            onChange={(value) => setCompressionLevel(value as z.infer<typeof compressionLevelEnum>)}
            disabled={archiveFormat === 'tar' || archiveFormat === 'itaf'}
            data={mappingToSelectData(compressionLevelLabelMapping)}
          />

          <NumberInput
            withAsterisk
            label={t('common.form.multiplexChannels', {})}
            description={t('common.form.multiplexChannelsDescription', {})}
            min={0}
            max={MAX_TRANSFER_MULTIPLEX_CHANNELS}
            value={multiplexChannels}
            onChange={(value) =>
              setMultiplexChannels(value === '' ? '' : Math.min(Number(value) || 0, MAX_TRANSFER_MULTIPLEX_CHANNELS))
            }
          />
        </Stack>

        <ModalFooter>
          <ConditionalTooltip
            enabled={selectedNodeUuid === NODE_AIO_UUID}
            label={t('pages.admin.nodes.tabs.servers.page.modal.transfer.tooltip.aioNotSupported', {})}
          >
            <Button
              color='blue'
              onClick={() => setOpenModal('confirm')}
              disabled={!selectedNodeUuid || selectedNodeUuid === NODE_AIO_UUID || multiplexChannels === ''}
            >
              {t('common.button.transfer', {})}
            </Button>
          </ConditionalTooltip>
          <Button variant='default' onClick={props.onClose}>
            {t('common.button.cancel', {})}
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}
