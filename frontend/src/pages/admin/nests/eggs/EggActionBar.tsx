import {
  faArrowTurnUp,
  faChevronDown,
  faEgg,
  faFileDownload,
  faRefresh,
  faShareAlt,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { z } from 'zod';
import deleteEggs from '@/api/admin/nests/eggs/deleteEggs.ts';
import exportEgg from '@/api/admin/nests/eggs/exportEgg.ts';
import updateEggsUsingRepository from '@/api/admin/nests/eggs/updateEggsUsingRepository.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import ActionBar from '@/elements/ActionBar.tsx';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import ItemPreviewList, { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ContextMenu from '@/elements/overlays/ContextMenu.tsx';
import { toPterodactylEgg } from '@/lib/domain/pterodactylEgg.ts';
import { downloadExportFile, type ResourceExportFormat } from '@/lib/download/export.ts';
import { ObjectSet } from '@/lib/objectSet.ts';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { useKeyboardShortcuts } from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import { useBulkAction } from '@/plugins/selection/useBulkAction.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import EggMoveModal from './modals/EggMoveModal.tsx';

export default function EggActionBar({
  nest,
  selectedEggs,
  invalidateEggs,
}: {
  nest: z.infer<typeof adminNestSchema>;
  selectedEggs: ObjectSet<z.infer<typeof adminEggSchema>, 'uuid'>;
  invalidateEggs: () => void;
}) {
  const { addToast } = useToast();
  const { t, tItem } = useTranslations();

  const canDelete = useAdminCan('eggs.delete');

  const [openModal, setOpenModal] = useState<'move' | 'delete' | null>(null);
  const [loading, setLoading] = useState(false);
  const { run, loading: bulkLoading } = useBulkAction();

  const doUpdateUsingRepository = () => {
    setLoading(true);

    updateEggsUsingRepository(nest.uuid, selectedEggs.keys())
      .then(({ updated }) => {
        invalidateEggs();
        addToast(
          t('pages.admin.nests.tabs.eggs.page.toast.updatedFromRepository', { eggs: tItem('egg', updated) }),
          'success',
        );
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  const doExport = (format: 'calagopus' | 'pterodactyl', fileType: ResourceExportFormat) =>
    run({
      action: 'export',
      items: selectedEggs.values(),
      itemKey: 'egg',
      verb: t('common.bulkActions.verb.exported', {}),
      request: (egg) =>
        exportEgg(nest.uuid, egg.uuid).then((exported) =>
          downloadExportFile(
            format === 'pterodactyl' ? toPterodactylEgg(exported) : exported,
            `egg-${egg.uuid}`,
            fileType,
          ),
        ),
    });

  const doDelete = async () => {
    await deleteEggs(nest.uuid, selectedEggs.keys())
      .then(({ deleted }) => {
        invalidateEggs();

        addToast(t('pages.admin.nests.tabs.eggs.page.toast.deletedBulk', { eggs: tItem('egg', deleted) }), 'success');
        setOpenModal(null);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      });
  };

  useKeyboardShortcuts({
    shortcuts: [
      {
        key: 'Delete',
        callback: () => setOpenModal('delete'),
      },
    ],
    enabled: canDelete && selectedEggs.size > 0 && openModal === null,
    deps: [],
  });

  return (
    <>
      <EggMoveModal
        nest={nest}
        eggs={selectedEggs.values()}
        onMoved={invalidateEggs}
        opened={openModal === 'move'}
        onClose={() => setOpenModal(null)}
      />
      <ConfirmationModal
        opened={openModal === 'delete'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.nests.tabs.eggs.page.modal.deleteEggs.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={doDelete}
      >
        <Stack>
          {t('common.modal.delete.content', { name: tItem('egg', selectedEggs.size) }).md()}

          <ItemPreviewList
            items={selectedEggs.values()}
            getKey={(egg) => egg.uuid}
            renderItem={(egg) => (
              <ItemPreviewRow icon={<FontAwesomeIcon icon={faEgg} />} name={egg.name} description={egg.author} />
            )}
          />
        </Stack>
      </ConfirmationModal>

      <ActionBar opened={selectedEggs.size > 0}>
        <AdminCan action='eggs.update'>
          <Button onClick={doUpdateUsingRepository} className='col-span-2' loading={loading}>
            <FontAwesomeIcon icon={faRefresh} className='mr-2' />{' '}
            {t('pages.admin.nests.tabs.eggs.page.button.updateFromRepository', {})}
          </Button>
          <Button onClick={() => setOpenModal('move')} className='col-span-2' disabled={loading}>
            <FontAwesomeIcon icon={faArrowTurnUp} className='mr-2' /> {t('common.button.move', {})}
          </Button>
        </AdminCan>
        <ContextMenu
          menuProps={{ position: 'top-start' }}
          items={[
            {
              type: 'action',
              icon: faFileDownload,
              label: t('common.button.exportAs', { format: 'JSON' }),
              onClick: () => doExport('calagopus', 'json'),
              color: 'gray',
            },
            {
              type: 'action',
              icon: faFileDownload,
              label: t('common.button.exportAs', { format: 'YAML' }),
              onClick: () => doExport('calagopus', 'yaml'),
              color: 'gray',
            },
            {
              type: 'action',
              icon: faFileDownload,
              label: t('common.button.exportAs', { format: 'Pterodactyl' }),
              onClick: () => doExport('pterodactyl', 'json'),
              color: 'gray',
            },
          ]}
        >
          {({ openMenu }) => (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                openMenu(rect.left, rect.top);
              }}
              className='col-span-2'
              variant='default'
              loading={bulkLoading === 'export'}
              rightSection={<FontAwesomeIcon icon={faChevronDown} />}
            >
              <FontAwesomeIcon icon={faShareAlt} className='mr-2' /> {t('common.button.export', {})}
            </Button>
          )}
        </ContextMenu>
        <AdminCan action='eggs.delete'>
          <Button color='red' onClick={() => setOpenModal('delete')} className='col-span-2' disabled={loading}>
            <FontAwesomeIcon icon={faTrash} className='mr-2' /> {t('common.button.delete', {})}
          </Button>
        </AdminCan>
      </ActionBar>
    </>
  );
}
