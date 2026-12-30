import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import deleteSchedule from '@/api/server/schedules/deleteSchedule.ts';
import exportSchedule from '@/api/server/schedules/exportSchedule.ts';
import triggerSchedule from '@/api/server/schedules/triggerSchedule.ts';
import updateSchedule from '@/api/server/schedules/updateSchedule.ts';
import ActionBar from '@/elements/ActionBar.tsx';
import Button from '@/elements/buttons/Button.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Menu from '@/elements/overlays/Menu.tsx';
import { downloadExportFile, ResourceExportFormat } from '@/lib/download/export.ts';
import { useBulkAction } from '@/plugins/selection/useBulkAction.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule } from '../types.ts';
import RunMenu from '../RunMenu.tsx';

interface ScheduleBulkBarProps {
  schedules: Schedule[];
  onFinished: () => void;
}

export default function ScheduleBulkBar({ schedules, onFinished }: ScheduleBulkBarProps) {
  const { t, tItem } = useTranslations();
  const serverUuid = useServerStore((state) => state.server.uuid);
  const canUpdate = useServerCan('schedules.update');
  const canDelete = useServerCan('schedules.delete');
  const { run, loading } = useBulkAction();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const enabled = schedules.filter((schedule) => schedule.enabled);
  const disabled = schedules.filter((schedule) => !schedule.enabled);

  const setEnabled = async (next: boolean) => {
    const items = next ? disabled : enabled;

    await run({
      action: next ? 'enable' : 'disable',
      itemKey: 'schedule',
      verb: next ? t('common.bulkActions.verb.enabled', {}) : t('common.bulkActions.verb.disabled', {}),
      items,
      skipped: schedules.length - items.length,
      request: (schedule) => updateSchedule(serverUuid, schedule.uuid, { enabled: next }),
      onFinished,
    });
  };

  const runNow = (skipCondition: boolean) =>
    run({
      action: 'run',
      itemKey: 'schedule',
      verb: t('common.bulkActions.verb.triggered', {}),
      items: enabled,
      skipped: disabled.length,
      request: (schedule) => triggerSchedule(serverUuid, schedule.uuid, skipCondition),
      onFinished,
    });

  const exportAs = (format: ResourceExportFormat) =>
    run({
      action: 'export',
      itemKey: 'schedule',
      verb: t('common.bulkActions.verb.exported', {}),
      items: schedules,
      request: async (schedule) =>
        downloadExportFile(await exportSchedule(serverUuid, schedule.uuid), `schedule-${schedule.uuid}`, format),
    });

  const hasConditions = enabled.some((schedule) => schedule.condition.type !== 'none');
  const runButton = (onClick?: () => void) => (
    <Button
      variant='default'
      disabled={enabled.length === 0 || loading !== null}
      loading={loading === 'run'}
      rightSection={onClick ? undefined : <FontAwesomeIcon icon={faChevronDown} size='xs' />}
      onClick={onClick}
    >
      {t('pages.server.schedules.button.runNow', {})}
    </Button>
  );

  return (
    <>
      <ConfirmationModal
        opened={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        title={t('pages.server.schedules.modal.deleteSchedules.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={async () => {
          await run({
            action: 'delete',
            itemKey: 'schedule',
            verb: t('common.bulkActions.verb.deleted', {}),
            items: schedules,
            request: (schedule) => deleteSchedule(serverUuid, schedule.uuid),
            onFinished,
          });
          setConfirmingDelete(false);
        }}
      >
        {t('common.modal.deleteFromServer.content', { name: tItem('schedule', schedules.length) }).md()}
      </ConfirmationModal>

      <ActionBar opened={schedules.length > 0}>
        <ExtensionSlot
          components={window.extensionContext.extensionRegistry.pages.server.schedules.actionBar.prependedComponents}
          name='schedules-actionBar-prepended'
        />
        {canUpdate && (
          <>
            {hasConditions ? (
              <RunMenu position='top' onRun={runNow}>
                {runButton()}
              </RunMenu>
            ) : (
              runButton(() => runNow(false))
            )}
            <Button
              variant='default'
              disabled={disabled.length === 0 || loading !== null}
              loading={loading === 'enable'}
              onClick={() => setEnabled(true)}
            >
              {t('common.button.enable', {})}
            </Button>
            <Button
              variant='default'
              disabled={enabled.length === 0 || loading !== null}
              loading={loading === 'disable'}
              onClick={() => setEnabled(false)}
            >
              {t('common.button.disable', {})}
            </Button>
          </>
        )}
        <Menu position='top' withinPortal>
          <Menu.Target>
            <Button
              variant='default'
              disabled={loading !== null}
              loading={loading === 'export'}
              rightSection={<FontAwesomeIcon icon={faChevronDown} size='xs' />}
            >
              {t('common.button.export', {})}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {(['json', 'yaml'] as const).map((format) => (
              <Menu.Item key={format} onClick={() => exportAs(format)}>
                {t('common.button.exportAs', { format: format.toUpperCase() })}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        {canDelete && (
          <Button color='red' disabled={loading !== null} onClick={() => setConfirmingDelete(true)}>
            {t('common.button.delete', {})}
          </Button>
        )}
        <ExtensionSlot
          components={window.extensionContext.extensionRegistry.pages.server.schedules.actionBar.appendedComponents}
          name='schedules-actionBar-appended'
        />
      </ActionBar>
    </>
  );
}
