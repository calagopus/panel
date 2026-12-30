import cronstrue from 'cronstrue';
import { describeCron, parseSimpleSchedule } from '@/lib/cron.ts';
import { cronstrueLocale } from '@/lib/cronstrueLocale.ts';
import {
  scheduleComparatorOperatorMapping,
  scheduleHttpMethodLabelMapping,
  scheduleResourceMetricLabelMapping,
  scheduleStepDescriptionMapping,
  serverBackupStatusLabelMapping,
  serverPowerActionLabelMapping,
  serverPowerStateLabelMapping,
} from '@/lib/enums.ts';
import { bytesToString } from '@/lib/format/size.ts';
import { formatMilliseconds } from '@/lib/format/time.ts';
import { getTranslations } from '@/providers/TranslationProvider.tsx';
import type { BackupSelector, Condition, DynamicValue, StepAction, Trigger, TriggerOf } from '../types.ts';
import { readEntries } from './wildcards.ts';

const dynamic = (value: DynamicValue | null | undefined) =>
  value && typeof value === 'object' ? `{{${value.variable}}}` : (value ?? '');

function describeUsage(usage: Pick<TriggerOf<'resource_usage'>, 'metric' | 'value' | 'percentage'>) {
  if (usage.percentage) {
    return getTranslations().t('pages.server.schedules.preCondition.valueOfLimit', { value: usage.value });
  }

  return usage.metric === 'cpu' ? `${usage.value}%` : bytesToString(usage.value);
}

export function describeTrigger(trigger: Trigger, scheduleNames?: Map<string, string>): string {
  const { t, language } = getTranslations();

  switch (trigger.type) {
    case 'cron':
      try {
        if (trigger.weekInterval <= 1 && parseSimpleSchedule(trigger.schedule)?.frequency === 'daily') {
          return cronstrue.toString(trigger.schedule, { locale: cronstrueLocale(language), verbose: true });
        }
        return describeCron(trigger.schedule, trigger.weekInterval, language);
      } catch {
        return trigger.schedule;
      }
    case 'power_action':
      return t('pages.server.schedules.trigger.powerAction', {
        action: serverPowerActionLabelMapping[trigger.action](),
      });
    case 'server_state':
      return t('pages.server.schedules.trigger.serverState', {
        state: serverPowerStateLabelMapping[trigger.state](),
      });
    case 'backup_status':
      return t('pages.server.schedules.trigger.backupStatus', {
        status: serverBackupStatusLabelMapping[trigger.status](),
      });
    case 'database_backup_status':
      return t('pages.server.schedules.trigger.databaseBackupStatus', {
        status: serverBackupStatusLabelMapping[trigger.status](),
      });
    case 'schedule_completion': {
      const schedule = scheduleNames?.get(trigger.schedule) ?? t('pages.server.schedules.trigger.otherSchedule', {});

      return trigger.successful
        ? t('pages.server.schedules.trigger.scheduleSucceeded', { schedule })
        : t('pages.server.schedules.trigger.scheduleFailed', { schedule });
    }
    case 'resource_usage': {
      const usage = {
        metric: scheduleResourceMetricLabelMapping[trigger.metric](),
        comparator: scheduleComparatorOperatorMapping[trigger.comparator],
        value: describeUsage(trigger),
      };

      return trigger.forSeconds > 0
        ? t('pages.server.schedules.trigger.resourceUsageFor', {
            ...usage,
            duration: formatMilliseconds(trigger.forSeconds * 1000),
          })
        : t('pages.server.schedules.trigger.resourceUsage', usage);
    }
    case 'console_line':
      return t('pages.server.schedules.trigger.consoleLine', { contains: trigger.contains });
    case 'crash':
      return t('pages.server.schedules.trigger.crash', {});
  }
}

export function describeCondition(condition: Condition, nested = false): string {
  const { t } = getTranslations();
  const wrap = (text: string) => (nested ? `(${text})` : text);
  const list = (conditions: Condition[]) =>
    conditions.map((child) => describeCondition(child, true)).join(', ') ||
    t('pages.server.schedules.condition.renderer.empty', {});

  switch (condition.type) {
    case 'none':
      return t('pages.server.schedules.condition.alwaysTrue', {});
    case 'and':
      return wrap(t('pages.server.schedules.condition.all', { conditions: list(condition.conditions) }));
    case 'or':
      return wrap(t('pages.server.schedules.condition.any', { conditions: list(condition.conditions) }));
    case 'not':
      return wrap(
        t('pages.server.schedules.condition.not', { condition: describeCondition(condition.condition, true) }),
      );
    case 'server_state':
      return t('pages.server.schedules.condition.renderer.serverState', {
        state: serverPowerStateLabelMapping[condition.state](),
      });
    case 'uptime':
      return t('pages.server.schedules.condition.renderer.uptime', {
        comparator: scheduleComparatorOperatorMapping[condition.comparator],
        value: formatMilliseconds(condition.value),
      });
    case 'resource_usage':
      return t('pages.server.schedules.condition.renderer.resourceUsage', {
        metric: scheduleResourceMetricLabelMapping[condition.metric](),
        comparator: scheduleComparatorOperatorMapping[condition.comparator],
        value: describeUsage(condition),
      });
    case 'file_exists':
      return t('pages.server.schedules.condition.renderer.fileExists', { file: condition.file });
    case 'variable_exists':
      return t('pages.server.schedules.condition.renderer.variableExists', { variable: condition.variable.variable });
    case 'variable_equals':
      return t('pages.server.schedules.condition.renderer.equals', {
        variable: condition.variable.variable,
        value: dynamic(condition.equals),
      });
    case 'variable_contains':
      return t('pages.server.schedules.condition.renderer.contains', {
        variable: condition.variable.variable,
        value: dynamic(condition.contains),
      });
    case 'variable_starts_with':
      return t('pages.server.schedules.condition.renderer.startsWith', {
        variable: condition.variable.variable,
        value: dynamic(condition.startsWith),
      });
    case 'variable_ends_with':
      return t('pages.server.schedules.condition.renderer.endsWith', {
        variable: condition.variable.variable,
        value: dynamic(condition.endsWith),
      });
  }
}

function describeBackup(backup: BackupSelector): string {
  const { t } = getTranslations();

  switch (backup.mode) {
    case 'latest':
      return t('pages.server.schedules.renderer.backupSelector.compactLatest', {});
    case 'oldest':
      return t('pages.server.schedules.renderer.backupSelector.compactOldest', {});
    case 'uuid':
      return t('pages.server.schedules.renderer.backupSelector.compact', { backup: dynamic(backup.uuid) });
    case 'name':
      return t('pages.server.schedules.renderer.backupSelector.compact', { backup: dynamic(backup.name) });
  }
}

const fileNames = ({ files, wildcards }: { files: string[]; wildcards: boolean }) =>
  readEntries(files, wildcards)
    .map((entry) => entry.value)
    .join(', ');

export function describeAction(action: StepAction): string {
  const { t } = getTranslations();

  switch (action.type) {
    case 'sleep':
      return t('pages.server.schedules.steps.sleep.renderer.compact', {
        duration: formatMilliseconds(action.duration),
      });
    case 'ensure':
    case 'if':
    case 'else_if':
      return describeCondition(action.condition);
    case 'else':
    case 'end_if':
      return scheduleStepDescriptionMapping[action.type]();
    case 'exit':
      return t('pages.server.schedules.steps.exit.renderer.compact', {
        successful: action.successful ? t('common.badge.successful', {}) : t('common.badge.failed', {}),
      });
    case 'wait_for_state':
      return t('pages.server.schedules.steps.waitForState.renderer.compact', {
        timeout: formatMilliseconds(action.timeout),
        state: serverPowerStateLabelMapping[action.state](),
      });
    case 'format':
      return t('pages.server.schedules.steps.format.renderer.compact', { outputInto: action.outputInto.variable });
    case 'match_regex':
      return t('pages.server.schedules.steps.matchRegex.renderer.compact', {
        input: dynamic(action.input),
        regex: action.regex,
      });
    case 'wait_for_console_line':
      return t('pages.server.schedules.steps.waitForConsoleLine.renderer.compact', {
        timeout: formatMilliseconds(action.timeout),
        contains: dynamic(action.contains),
      });
    case 'send_power':
      return serverPowerActionLabelMapping[action.action]();
    case 'send_command':
      return t('pages.server.schedules.steps.sendCommand.renderer.compact', { command: dynamic(action.command) });
    case 'create_backup':
      return action.name
        ? t('pages.server.schedules.steps.createBackup.renderer.compact', { name: dynamic(action.name) })
        : t('pages.server.schedules.steps.createBackup.renderer.compactAuto', {});
    case 'create_database_backup':
      return action.name
        ? t('pages.server.schedules.steps.createDatabaseBackup.renderer.compact', { name: dynamic(action.name) })
        : t('pages.server.schedules.steps.createDatabaseBackup.renderer.compactAuto', {});
    case 'restore_backup':
    case 'restore_database_backup':
      return t('pages.server.schedules.backup.restore', { backup: describeBackup(action.backup) });
    case 'delete_backup':
    case 'delete_database_backup':
      return t('pages.server.schedules.backup.delete', { backup: describeBackup(action.backup) });
    case 'move_backup':
    case 'move_database_backup':
      return t('pages.server.schedules.backup.move', { backup: describeBackup(action.backup) });
    case 'create_directory':
      return t('pages.server.schedules.steps.createDirectory.renderer.compact', {
        name: dynamic(action.name),
        root: dynamic(action.root),
      });
    case 'write_file':
      return t('pages.server.schedules.steps.writeFile.renderer.compact', { file: dynamic(action.file) });
    case 'copy_file':
      return t('pages.server.schedules.steps.copyFile.renderer.compact', {
        file: dynamic(action.file),
        destination: dynamic(action.destination),
      });
    case 'delete_files':
      return action.trash
        ? t('pages.server.schedules.steps.deleteFiles.renderer.compactTrash', { files: fileNames(action) })
        : t('pages.server.schedules.steps.deleteFiles.renderer.compact', { files: fileNames(action) });
    case 'rename_files':
      return t('pages.server.schedules.steps.renameFiles.renderer.compact', {
        files: action.files.map((file) => `${file.from} → ${file.to}`).join(', '),
      });
    case 'compress_files':
      return t('pages.server.schedules.steps.compressFiles.renderer.compact', {
        files: fileNames(action),
        root: dynamic(action.root),
        name: dynamic(action.name),
      });
    case 'decompress_file':
      return t('pages.server.schedules.steps.decompressFile.renderer.compact', {
        file: dynamic(action.file),
        root: dynamic(action.root),
      });
    case 'patch_files':
      return t('pages.server.schedules.steps.patchFiles.renderer.compact', {
        patch: dynamic(action.patch),
        root: dynamic(action.root),
      });
    case 'pull_file':
      return t('pages.server.schedules.steps.pullFile.renderer.compact', {
        url: dynamic(action.url),
        root: dynamic(action.root),
      });
    case 'update_startup_variable':
      return t('pages.server.schedules.steps.updateStartupVariable.renderer.compact', {
        variable: dynamic(action.envVariable),
        value: dynamic(action.value),
      });
    case 'update_startup_command':
      return t('pages.server.schedules.steps.updateStartupCommand.renderer.compact', {
        command: dynamic(action.command),
      });
    case 'update_startup_docker_image':
      return t('pages.server.schedules.steps.updateStartupDockerImage.renderer.compact', {
        image: dynamic(action.image),
      });
    case 'http_request':
      return t('pages.server.schedules.steps.httpRequest.renderer.compact', {
        method: scheduleHttpMethodLabelMapping[action.method],
        url: action.url,
      });
  }
}
