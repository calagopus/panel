import { ModalProps } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getAvailableNodeAllocations from '@/api/admin/nodes/allocations/getAvailableNodeAllocations.ts';
import getNodes from '@/api/admin/nodes/getNodes.ts';
import getServerBackups from '@/api/admin/servers/backups/getServerBackups.ts';
import postTransfer from '@/api/admin/servers/postTransfer.ts';
import { getEmptyPaginationSet, httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { MAX_TRANSFER_MULTIPLEX_CHANNELS, NODE_AIO_UUID } from '@/lib/domain/node.ts';
import { formatAllocation } from '@/lib/domain/server.ts';
import { compressionLevelLabelMapping, mappingToSelectData, transferArchiveFormatLabelMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminNodeAllocationSchema, adminNodeSchema } from '@/lib/schemas/admin/nodes.ts';
import { AdminServer, adminServerBackupSchema } from '@/lib/schemas/admin/servers.ts';
import { transferArchiveFormat } from '@/lib/schemas/generic.ts';
import { compressionLevel as compressionLevelEnum } from '@/lib/schemas/server/files.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function ServerTransferModal({ server, ...props }: ModalProps & { server: AdminServer }) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const canReadNodeAllocations = useAdminCan('nodes.allocations');
  const canReadBackups = useAdminCan('nodes.backups');

  const [openModal, setOpenModal] = useState<'confirm' | null>(null);
  const [selectedNodeUuid, setSelectedNodeUuid] = useState<string | null>(null);
  const [selectedPrimaryAllocationUuid, setSelectedPrimaryAllocationUuid] = useState<string | null>(null);
  const [selectedAllocationUuids, setSelectedAllocationUuids] = useState<string[]>([]);
  const [selectedBackupUuids, setSelectedBackupsUuids] = useState<string[]>([]);
  const [deleteSourceBackups, setDeleteSourceBackups] = useState(false);
  const [archiveFormat, setArchiveFormat] = useState<z.infer<typeof transferArchiveFormat>>('tar_zstd');
  const [compressionLevel, setCompressionLevel] = useState<z.infer<typeof compressionLevelEnum>>('good_speed');
  const [multiplexChannels, setMultiplexChannels] = useState<number | ''>(0);

  const nodes = useInfiniteSearchableResource<z.infer<typeof adminNodeSchema>>({
    queryKey: queryKeys.admin.nodes.all(),
    fetcher: (page, search) => getNodes(page, search),
  });
  const availablePrimaryAllocations = useInfiniteSearchableResource<z.infer<typeof adminNodeAllocationSchema>>({
    queryKey: selectedNodeUuid
      ? queryKeys.admin.nodes.availableAllocations(selectedNodeUuid)
      : ['admin', 'nodes', 'primary-allocations'],
    fetcher: (page, search) =>
      selectedNodeUuid
        ? getAvailableNodeAllocations(selectedNodeUuid, page, search)
        : Promise.resolve(getEmptyPaginationSet()),
    deps: [selectedNodeUuid],
    canRequest: canReadNodeAllocations,
  });
  const availableAllocations = useInfiniteSearchableResource<z.infer<typeof adminNodeAllocationSchema>>({
    queryKey: selectedNodeUuid
      ? queryKeys.admin.nodes.availableAllocations(selectedNodeUuid)
      : ['admin', 'nodes', 'allocations'],
    fetcher: (page, search) =>
      selectedNodeUuid
        ? getAvailableNodeAllocations(selectedNodeUuid, page, search)
        : Promise.resolve(getEmptyPaginationSet()),
    deps: [selectedNodeUuid],
    canRequest: canReadNodeAllocations,
  });
  const backups = useInfiniteSearchableResource<z.infer<typeof adminServerBackupSchema>>({
    queryKey: queryKeys.admin.backups.byServer(server.uuid),
    fetcher: (page, search) => getServerBackups(server.uuid, page, search).then(({ backups }) => backups),
    canRequest: props.opened && canReadBackups,
  });

  const transferableBackups = backups.items.filter((backup) => !backup.isShared);

  useEffect(() => {
    if (props.opened) return;

    setOpenModal(null);
    setSelectedNodeUuid(null);
    setSelectedPrimaryAllocationUuid(null);
    setSelectedAllocationUuids([]);
    setSelectedBackupsUuids([]);
    setDeleteSourceBackups(false);
    setArchiveFormat('tar_zstd');
    setCompressionLevel('good_speed');
    setMultiplexChannels(0);
    nodes.setSearch('');
    availablePrimaryAllocations.setSearch('');
    availableAllocations.setSearch('');
    backups.setSearch('');
  }, [props.opened]);

  const closeAll = () => {
    props.onClose();
    setOpenModal(null);
  };

  const doTransfer = async () => {
    await postTransfer(server.uuid, {
      nodeUuid: selectedNodeUuid!,
      allocationUuid: selectedPrimaryAllocationUuid,
      allocationUuids: selectedAllocationUuids,
      backups: selectedBackupUuids,
      deleteSourceBackups,
      archiveFormat,
      compressionLevel,
      multiplexChannels: Number(multiplexChannels),
    })
      .then(() => {
        addToast(t('pages.admin.servers.tabs.management.page.transfer.toast.started', {}), 'success');
        closeAll();
        navigate(`/server/${server.uuidShort}`);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
        availablePrimaryAllocations.refetch();
        availableAllocations.refetch();
      });
  };

  return (
    <>
      <ConfirmationModal
        opened={openModal === 'confirm'}
        onClose={closeAll}
        title={t('pages.admin.servers.tabs.management.page.transfer.modal.confirm.title', {})}
        confirm={t('common.button.transfer', {})}
        onConfirmed={doTransfer}
      >
        {!canReadBackups && (
          <Alert color='yellow' mb='md'>
            {t('pages.admin.servers.tabs.management.page.transfer.modal.confirm.alert.backupsNotReadable', {})}
          </Alert>
        )}
        {transferableBackups.some((backup) => !selectedBackupUuids.includes(backup.uuid)) && (
          <Alert color='yellow' mb='md'>
            {t('pages.admin.servers.tabs.management.page.transfer.modal.confirm.alert.notAllBackupsSelected', {})}
          </Alert>
        )}
        {t('pages.admin.servers.tabs.management.page.transfer.modal.confirm.content', {
          name: server.name,
          from: server.node.name,
          to: nodes.items.find((node) => node.uuid === selectedNodeUuid)?.name ?? '',
        }).md()}
      </ConfirmationModal>

      <Modal
        title={t('pages.admin.servers.tabs.management.page.transfer.modal.title', {})}
        {...props}
        opened={props.opened && !openModal}
      >
        <Stack>
          <Select
            withAsterisk
            label={t('common.table.columns.node', {})}
            placeholder={t('common.table.columns.node', {})}
            value={selectedNodeUuid || ''}
            onChange={(value) => {
              if (value !== selectedNodeUuid) {
                setSelectedPrimaryAllocationUuid(null);
                setSelectedAllocationUuids([]);
                availablePrimaryAllocations.setSearch('');
                availableAllocations.setSearch('');
              }
              setSelectedNodeUuid(value);
            }}
            data={nodes.items
              .filter((node) => node.uuid !== server.node.uuid)
              .map((node) => ({
                label: node.name,
                value: node.uuid,
              }))}
            searchable
            searchValue={nodes.search}
            onSearchChange={nodes.setSearch}
            infiniteScroll={nodes.infiniteScroll}
            loading={nodes.loading}
          />

          <Select
            label={t('common.form.primaryAllocation', {})}
            placeholder={t('common.form.primaryAllocation', {})}
            value={selectedPrimaryAllocationUuid}
            disabled={!selectedNodeUuid}
            onChange={(value) => setSelectedPrimaryAllocationUuid(value)}
            data={availablePrimaryAllocations.items
              .filter((alloc) => !selectedAllocationUuids.includes(alloc.uuid))
              .map((alloc) => ({
                label: formatAllocation(alloc),
                value: alloc.uuid,
              }))}
            searchable
            searchValue={availablePrimaryAllocations.search}
            onSearchChange={availablePrimaryAllocations.setSearch}
            infiniteScroll={availablePrimaryAllocations.infiniteScroll}
            onDropdownOpen={() => availablePrimaryAllocations.refetch()}
            allowDeselect
            loading={availablePrimaryAllocations.loading}
          />

          <MultiSelect
            label={t('common.form.additionalAllocations', {})}
            placeholder={t('common.form.additionalAllocations', {})}
            value={selectedAllocationUuids}
            disabled={!selectedNodeUuid}
            onChange={(value) => setSelectedAllocationUuids(value)}
            data={availableAllocations.items
              .filter((alloc) => alloc.uuid !== selectedPrimaryAllocationUuid)
              .map((alloc) => ({
                label: formatAllocation(alloc),
                value: alloc.uuid,
              }))}
            searchable
            searchValue={availableAllocations.search}
            onSearchChange={availableAllocations.setSearch}
            infiniteScroll={availableAllocations.infiniteScroll}
            onDropdownOpen={() => availableAllocations.refetch()}
            loading={availableAllocations.loading}
          />

          <MultiSelect
            label={t('pages.admin.servers.tabs.management.page.transfer.modal.form.backupsToTransfer', {})}
            placeholder={t('pages.admin.servers.tabs.management.page.transfer.modal.form.backupsToTransfer', {})}
            value={selectedBackupUuids}
            disabled={!canReadBackups}
            onChange={(value) => setSelectedBackupsUuids(value)}
            data={transferableBackups.map((backup) => ({
              label: backup.name,
              value: backup.uuid,
            }))}
            searchable
            searchValue={backups.search}
            onSearchChange={backups.setSearch}
            infiniteScroll={backups.infiniteScroll}
            loading={backups.loading}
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
            placeholder={t('common.form.multiplexChannels', {})}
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
            label={t('pages.admin.servers.tabs.management.page.transfer.modal.tooltip.aioNotSupported', {})}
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
