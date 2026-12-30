import {
  faChevronDown,
  faClone,
  faEllipsisVertical,
  faFileDownload,
  faPen,
  faPlay,
  faStop,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { z } from 'zod';
import abortSchedule from '@/api/server/schedules/abortSchedule.ts';
import deleteSchedule from '@/api/server/schedules/deleteSchedule.ts';
import duplicateSchedule from '@/api/server/schedules/duplicateSchedule.ts';
import exportSchedule from '@/api/server/schedules/exportSchedule.ts';
import triggerSchedule from '@/api/server/schedules/triggerSchedule.ts';
import updateSchedule from '@/api/server/schedules/updateSchedule.ts';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import ResourceDuplicateModal from '@/elements/modals/ResourceDuplicateModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Menu from '@/elements/overlays/Menu.tsx';
import { downloadExportFile, ResourceExportFormat } from '@/lib/download/export.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule } from './types.ts';
import { useAllSchedules } from './lib/useAllSchedules.ts';
import RunMenu from './RunMenu.tsx';

export const MAX_NAME_LENGTH = 255;
const nameSchema = z.string().min(1).max(MAX_NAME_LENGTH);

export function RunControl({ schedule }: { schedule: Schedule }) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const serverUuid = useServerStore((state) => state.server.uuid);
  const running = useServerStore((state) => !!state.runningScheduleSteps.get(schedule.uuid));
  const setRunningStep = useServerStore((state) => state.setRunningScheduleStep);
  const canUpdate = useServerCan('schedules.update');
  const [loading, setLoading] = useState(false);

  if (!canUpdate) return null;

  const run = async (request: () => Promise<void>, success: string) => {
    setLoading(true);
    await toastAction.safe(request, { success });
    setLoading(false);
  };

  const start = (skipCondition: boolean) =>
    run(
      () => triggerSchedule(serverUuid, schedule.uuid, skipCondition),
      t('pages.server.schedules.toast.triggered', {}),
    );

  if (running) {
    return (
      <Button
        color='red'
        variant='light'
        loading={loading}
        leftSection={<FontAwesomeIcon icon={faStop} />}
        onClick={() =>
          run(
            async () => {
              await abortSchedule(serverUuid, schedule.uuid);
              // a stopped run never reports that it completed
              setRunningStep(schedule.uuid, null);
            },
            t('pages.server.schedules.run.stopped', {}),
          )
        }
      >
        {t('pages.server.schedules.run.stop', {})}
      </Button>
    );
  }

  const runButton = (onClick?: () => Promise<void>) => (
    <ConditionalTooltip enabled={!schedule.enabled} label={t('pages.server.schedules.view.tooltip.cannotRun', {})}>
      <Button
        variant='default'
        loading={loading}
        disabled={!schedule.enabled}
        leftSection={<FontAwesomeIcon icon={faPlay} />}
        rightSection={onClick ? undefined : <FontAwesomeIcon icon={faChevronDown} size='xs' />}
        onClick={onClick}
      >
        {t('pages.server.schedules.button.runNow', {})}
      </Button>
    </ConditionalTooltip>
  );

  if (schedule.condition.type === 'none' || !schedule.enabled) return runButton(() => start(false));

  return (
    <RunMenu position='bottom-end' onRun={start}>
      <div>{runButton()}</div>
    </RunMenu>
  );
}

interface ScheduleMenuProps {
  schedule: Schedule;
  onRenamed?: (name: string) => void;
  onDeleted?: () => void;
}

export function ScheduleMenu({ schedule, onRenamed, onDeleted }: ScheduleMenuProps) {
  const { t, tItem } = useTranslations();
  const toastAction = useToastAction();
  const server = useServerStore((state) => state.server);
  const [openModal, setOpenModal] = useState<'rename' | 'duplicate' | 'delete' | null>(null);

  const canCreate = useServerCan('schedules.create');
  const canUpdate = useServerCan('schedules.update');
  const canDelete = useServerCan('schedules.delete');

  const { data: allSchedules } = useAllSchedules(canCreate);
  const limit = server.featureLimits.schedules;
  const atLimit = !!allSchedules && allSchedules.length >= limit;

  const invalidate = [queryKeys.server(server.uuid).schedules.all()];
  const close = () => setOpenModal(null);

  const doExport = (format: ResourceExportFormat) =>
    toastAction.safe(
      async () => {
        const data = await exportSchedule(server.uuid, schedule.uuid);
        downloadExportFile(data, `schedule-${schedule.uuid}`, format);
      },
      { success: t('pages.server.schedules.toast.exported', {}) },
    );

  return (
    <>
      <NameFormModal
        opened={openModal === 'rename'}
        onClose={close}
        title={t('pages.server.schedules.renameTitle', {})}
        label={t('pages.server.schedules.form.scheduleName', {})}
        submitLabel={t('common.button.save', {})}
        initialName={schedule.name}
        schema={nameSchema}
        onSubmit={async (name) => {
          await toastAction(updateSchedule(server.uuid, schedule.uuid, { name }), {
            success: t('pages.server.schedules.toast.updated', {}),
            invalidate,
          });
          onRenamed?.(name);
        }}
      />
      <ResourceDuplicateModal
        opened={openModal === 'duplicate'}
        onClose={close}
        resourceName={t('pages.server.schedules.resourceName', {})}
        sourceName={schedule.name}
        maxLength={MAX_NAME_LENGTH}
        duplicate={(name) => toastAction(duplicateSchedule(server.uuid, schedule.uuid, name), { invalidate })}
        redirectTo={(duplicated) => `/server/${server.uuidShort}/schedules/${duplicated.uuid}`}
      />
      <ConfirmationModal
        opened={openModal === 'delete'}
        onClose={close}
        title={t('pages.server.schedules.modal.deleteSchedule.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={async () => {
          await toastAction(deleteSchedule(server.uuid, schedule.uuid), {
            success: t('pages.server.schedules.toast.deleted', {}),
            invalidate,
          });
          close();
          onDeleted?.();
        }}
      >
        {t('common.modal.deleteFromServer.content', { name: schedule.name }).md()}
      </ConfirmationModal>

      <Menu position='bottom-end' withinPortal>
        <Menu.Target>
          <ActionIcon size='input-sm' variant='subtle' color='gray' aria-label={t('common.table.rowActions', {})}>
            <FontAwesomeIcon icon={faEllipsisVertical} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          {canUpdate && (
            <Menu.Item leftSection={<FontAwesomeIcon icon={faPen} />} onClick={() => setOpenModal('rename')}>
              {t('pages.server.schedules.rename', {})}
            </Menu.Item>
          )}
          {canCreate && (
            <ConditionalTooltip
              enabled={atLimit}
              label={t('common.tooltip.limitReached.server', { items: tItem('schedule', limit) })}
            >
              <Menu.Item
                disabled={atLimit}
                leftSection={<FontAwesomeIcon icon={faClone} />}
                onClick={() => setOpenModal('duplicate')}
              >
                {t('common.button.duplicate', {})}
              </Menu.Item>
            </ConditionalTooltip>
          )}
          {(['json', 'yaml'] as const).map((format) => (
            <Menu.Item
              key={format}
              leftSection={<FontAwesomeIcon icon={faFileDownload} />}
              onClick={() => doExport(format)}
            >
              {t('common.button.exportAs', { format: format.toUpperCase() })}
            </Menu.Item>
          ))}
          {canDelete && (
            <>
              <Menu.Divider />
              <Menu.Item
                color='red'
                leftSection={<FontAwesomeIcon icon={faTrash} />}
                onClick={() => setOpenModal('delete')}
              >
                {t('common.button.delete', {})}
              </Menu.Item>
            </>
          )}
        </Menu.Dropdown>
      </Menu>
    </>
  );
}
