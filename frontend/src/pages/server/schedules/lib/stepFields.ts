import type { getTranslations } from '@/providers/TranslationProvider.tsx';
import {
  archiveFormatLabelMapping,
  mappingToSelectData,
  patchFormatLabelMapping,
  scheduleHttpMethodLabelMapping,
  serverPowerStateLabelMapping,
} from '@/lib/enums.ts';
import type { StepActionOf, StepType } from '../types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

type Text = (t: ReturnType<typeof getTranslations>['t']) => string;
type SelectData = { value: string; label: string }[];

type FieldKind =
  | { kind: 'dynamic'; nullable?: boolean; multiline?: boolean; path?: 'file' | 'directory' }
  | { kind: 'text'; multiline?: boolean; monospace?: boolean }
  | { kind: 'switch' }
  | { kind: 'select'; data: () => SelectData }
  | { kind: 'powerAction' }
  | { kind: 'number'; min: number }
  | { kind: 'duration'; max: number }
  | { kind: 'variable'; nullable?: boolean }
  | { kind: 'variableList' }
  | { kind: 'condition' }
  | { kind: 'backup' }
  | { kind: 'backupGroup' }
  | { kind: 'databaseInstance'; nullable?: boolean }
  | { kind: 'fileSelection' }
  | { kind: 'ignoredFiles' }
  | { kind: 'renameList' }
  | { kind: 'headerList' };

export type StepField<K extends string = string> = FieldKind & {
  key: K;
  label: Text;
  description?: Text;
  placeholder?: Text;
};

type FieldsOf<T extends StepType> = StepField<Exclude<keyof StepActionOf<T>, 'type'> & string>[];

const label = {
  root: (t) => t('pages.server.schedules.form.rootPath', {}),
  command: (t) => t('common.form.command', {}),
  destination: (t) => t('common.form.destination', {}),
  fileName: (t) => t('common.form.fileName', {}),
  filePath: (t) => t('common.form.filePath', {}),
  outputInto: (t) => t('pages.server.schedules.form.outputInto', {}),
  timeout: (t) => t('pages.server.schedules.form.timeout', {}),
  backupName: (t) => t('pages.server.schedules.steps.createBackup.form.backupName', {}),
  backupGroup: (t) => t('pages.server.backupGroups.group', {}),
  targetGroup: (t) => t('pages.server.schedules.steps.moveBackup.form.targetGroup', {}),
  databaseInstance: (t) => t('pages.server.schedules.steps.createDatabaseBackup.form.databaseInstance', {}),
} satisfies Record<string, Text>;

const ignoreFailure = {
  kind: 'switch',
  key: 'ignoreFailure',
  label: (t) => t('pages.server.schedules.form.ignoreFailure', {}),
} as const satisfies StepField;

const foreground = {
  kind: 'switch',
  key: 'foreground',
  label: (t) => t('pages.server.schedules.form.waitForCompletion', {}),
  description: (t) => t('pages.server.schedules.form.waitForCompletionDescription', {}),
} as const satisfies StepField;

const caseInsensitive = {
  kind: 'switch',
  key: 'caseInsensitive',
  label: (t) => t('pages.server.schedules.form.caseInsensitive', {}),
} as const satisfies StepField;

const root = { kind: 'dynamic', key: 'root', path: 'directory', label: label.root } as const satisfies StepField;
const condition = { kind: 'condition', key: 'condition', label: () => '' } as const satisfies StepField;

const sourceInstance = {
  kind: 'databaseInstance',
  nullable: true,
  label: (t) => t('pages.server.schedules.form.sourceDatabaseInstance', {}),
  description: (t) => t('pages.server.schedules.form.sourceDatabaseInstanceDescription', {}),
  placeholder: (t) => t('pages.server.schedules.form.sourceDatabaseInstanceAny', {}),
} as const satisfies Partial<StepField>;

export const stepFields: { [T in StepType]: FieldsOf<T> } = {
  sleep: [
    {
      kind: 'duration',
      key: 'duration',
      max: DAY_MS,
      label: (t) => t('pages.server.schedules.form.duration', {}),
    },
  ],
  ensure: [condition],
  if: [condition],
  else_if: [condition],
  else: [],
  end_if: [],
  exit: [
    {
      kind: 'switch',
      key: 'successful',
      label: (t) => t('pages.server.schedules.steps.exit.form.successful', {}),
    },
  ],
  wait_for_state: [
    {
      kind: 'select',
      key: 'state',
      label: (t) => t('pages.server.schedules.form.serverState', {}),
      data: () => mappingToSelectData(serverPowerStateLabelMapping),
    },
    { kind: 'duration', key: 'timeout', max: DAY_MS, label: label.timeout },
    ignoreFailure,
  ],
  format: [
    {
      kind: 'text',
      key: 'format',
      multiline: true,
      label: (t) => t('pages.server.schedules.steps.format.form.formatString', {}),
      description: (t) =>
        t('pages.server.schedules.steps.format.form.formatStringDescription', {
          wrapper: '{{ }}',
        }),
    },
    { kind: 'variable', key: 'outputInto', label: label.outputInto },
  ],
  match_regex: [
    {
      kind: 'dynamic',
      key: 'input',
      label: (t) => t('pages.server.schedules.steps.matchRegex.form.input', {}),
    },
    {
      kind: 'text',
      key: 'regex',
      monospace: true,
      label: (t) => t('pages.server.schedules.steps.matchRegex.form.regex', {}),
    },
    {
      kind: 'variableList',
      key: 'outputInto',
      label: (t) => t('pages.server.schedules.steps.matchRegex.form.outputs', {}),
      description: (t) => t('pages.server.schedules.form.skipOutput', {}),
    },
  ],
  wait_for_console_line: [
    {
      kind: 'dynamic',
      key: 'contains',
      label: (t) => t('common.form.lineContains', {}),
    },
    caseInsensitive,
    { kind: 'duration', key: 'timeout', max: DAY_MS, label: label.timeout },
    { kind: 'variable', key: 'outputInto', nullable: true, label: label.outputInto },
    ignoreFailure,
  ],
  send_power: [{ kind: 'powerAction', key: 'action', label: (t) => t('common.form.powerAction', {}) }, ignoreFailure],
  send_command: [{ kind: 'dynamic', key: 'command', label: label.command }, ignoreFailure],
  create_backup: [
    { kind: 'dynamic', key: 'name', nullable: true, label: label.backupName },
    { kind: 'backupGroup', key: 'backupGroupUuid', label: label.backupGroup },
    {
      kind: 'ignoredFiles',
      key: 'ignoredFiles',
      label: (t) => t('pages.server.schedules.form.ignoredFiles', {}),
    },
    {
      kind: 'variable',
      key: 'outputInto',
      nullable: true,
      label: (t) => t('pages.server.schedules.steps.createBackup.form.outputInto', {}),
    },
    foreground,
    ignoreFailure,
  ],
  create_database_backup: [
    { kind: 'databaseInstance', key: 'databaseInstanceUuid', label: label.databaseInstance },
    { kind: 'dynamic', key: 'name', nullable: true, label: label.backupName },
    { kind: 'backupGroup', key: 'backupGroupUuid', label: label.backupGroup },
    {
      kind: 'variable',
      key: 'outputInto',
      nullable: true,
      label: (t) => t('pages.server.schedules.steps.createBackup.form.outputInto', {}),
    },
    foreground,
    ignoreFailure,
  ],
  restore_backup: [
    {
      kind: 'backup',
      key: 'backup',
      label: (t) => t('pages.server.schedules.steps.restoreBackup.form.backupSelector', {}),
    },
    {
      kind: 'switch',
      key: 'truncateDirectory',
      label: (t) => t('pages.server.schedules.steps.restoreBackup.form.truncateDirectory', {}),
    },
    {
      kind: 'switch',
      key: 'restoreStartup',
      label: (t) => t('pages.server.schedules.steps.restoreBackup.form.restoreStartup', {}),
    },
    ignoreFailure,
  ],
  delete_backup: [
    {
      kind: 'backup',
      key: 'backup',
      label: (t) => t('pages.server.schedules.steps.deleteBackup.form.backupSelector', {}),
    },
    ignoreFailure,
  ],
  move_backup: [
    {
      kind: 'backup',
      key: 'backup',
      label: (t) => t('pages.server.schedules.steps.moveBackup.form.backupSelector', {}),
    },
    { kind: 'backupGroup', key: 'backupGroupUuid', label: label.targetGroup },
    ignoreFailure,
  ],
  delete_database_backup: [
    {
      kind: 'backup',
      key: 'backup',
      label: (t) => t('pages.server.schedules.steps.deleteDatabaseBackup.form.backupSelector', {}),
    },
    { ...sourceInstance, key: 'databaseInstanceUuid' },
    ignoreFailure,
  ],
  move_database_backup: [
    {
      kind: 'backup',
      key: 'backup',
      label: (t) => t('pages.server.schedules.steps.moveDatabaseBackup.form.backupSelector', {}),
    },
    { ...sourceInstance, key: 'databaseInstanceUuid' },
    { kind: 'backupGroup', key: 'backupGroupUuid', label: label.targetGroup },
    ignoreFailure,
  ],
  restore_database_backup: [
    {
      kind: 'backup',
      key: 'backup',
      label: (t) => t('pages.server.schedules.steps.restoreDatabaseBackup.form.backupSelector', {}),
    },
    { ...sourceInstance, key: 'sourceDatabaseInstanceUuid' },
    {
      kind: 'databaseInstance',
      key: 'databaseInstanceUuid',
      nullable: true,
      label: (t) => t('pages.server.schedules.steps.restoreDatabaseBackup.form.targetDatabaseInstance', {}),
      description: (t) =>
        t('pages.server.schedules.steps.restoreDatabaseBackup.form.targetDatabaseInstanceDescription', {}),
      placeholder: (t) => t('pages.server.schedules.steps.restoreDatabaseBackup.form.targetDatabaseInstanceSource', {}),
    },
    ignoreFailure,
  ],
  create_directory: [
    root,
    { kind: 'dynamic', key: 'name', label: (t) => t('common.form.directoryName', {}) },
    ignoreFailure,
  ],
  write_file: [
    { kind: 'dynamic', key: 'file', path: 'file', label: label.filePath },
    {
      kind: 'dynamic',
      key: 'content',
      multiline: true,
      label: (t) => t('common.form.content', {}),
    },
    { kind: 'switch', key: 'append', label: (t) => t('pages.server.schedules.form.append', {}) },
    ignoreFailure,
  ],
  copy_file: [
    {
      kind: 'dynamic',
      key: 'file',
      path: 'file',
      label: (t) => t('pages.server.schedules.steps.copyFile.form.sourceFile', {}),
    },
    { kind: 'dynamic', key: 'destination', label: label.destination },
    foreground,
    ignoreFailure,
  ],
  delete_files: [
    root,
    {
      kind: 'fileSelection',
      key: 'files',
      label: (t) => t('pages.server.schedules.steps.deleteFiles.form.filesToDelete', {}),
    },
    {
      kind: 'switch',
      key: 'trash',
      label: (t) => t('pages.server.schedules.steps.deleteFiles.form.trash', {}),
      description: (t) => t('pages.server.schedules.steps.deleteFiles.form.trashDescription', {}),
    },
    ignoreFailure,
  ],
  rename_files: [
    root,
    {
      kind: 'renameList',
      key: 'files',
      label: (t) => t('pages.server.schedules.steps.renameFiles.form.files', {}),
    },
    ignoreFailure,
  ],
  compress_files: [
    root,
    {
      kind: 'fileSelection',
      key: 'files',
      label: (t) => t('pages.server.schedules.steps.compressFiles.form.filesToCompress', {}),
    },
    { kind: 'dynamic', key: 'name', label: (t) => t('common.form.archiveName', {}) },
    {
      kind: 'select',
      key: 'format',
      label: (t) => t('common.form.archiveFormat', {}),
      data: () => mappingToSelectData(archiveFormatLabelMapping),
    },
    foreground,
    ignoreFailure,
  ],
  decompress_file: [
    root,
    {
      kind: 'dynamic',
      key: 'file',
      label: (t) => t('pages.server.schedules.steps.decompressFile.form.file', {}),
    },
    foreground,
    ignoreFailure,
  ],
  patch_files: [
    root,
    {
      kind: 'select',
      key: 'format',
      label: (t) => t('common.form.type', {}),
      data: () => mappingToSelectData(patchFormatLabelMapping),
    },
    {
      kind: 'dynamic',
      key: 'patch',
      label: (t) => t('pages.server.schedules.steps.patchFiles.form.patch', {}),
    },
    {
      kind: 'dynamic',
      key: 'file',
      nullable: true,
      label: (t) => t('pages.server.schedules.form.patchTarget', {}),
    },
    {
      kind: 'number',
      key: 'strip',
      min: 0,
      label: (t) => t('pages.server.schedules.form.strip', {}),
    },
    ignoreFailure,
  ],
  pull_file: [
    { kind: 'dynamic', key: 'url', label: (t) => t('common.form.url', {}) },
    root,
    { kind: 'dynamic', key: 'fileName', nullable: true, label: label.fileName },
    {
      kind: 'switch',
      key: 'useHeader',
      label: (t) => t('pages.server.schedules.steps.pullFile.form.useHeader', {}),
      description: (t) => t('pages.server.schedules.steps.pullFile.form.useHeaderDescription', {}),
    },
    foreground,
    ignoreFailure,
  ],
  update_startup_variable: [
    { kind: 'dynamic', key: 'envVariable', label: (t) => t('common.form.envVariable', {}) },
    { kind: 'dynamic', key: 'value', label: (t) => t('pages.server.schedules.form.value', {}) },
    ignoreFailure,
  ],
  update_startup_command: [
    {
      kind: 'dynamic',
      key: 'command',
      multiline: true,
      label: (t) => t('common.form.startupCommand', {}),
    },
    ignoreFailure,
  ],
  update_startup_docker_image: [
    { kind: 'dynamic', key: 'image', label: (t) => t('common.form.dockerImage', {}) },
    ignoreFailure,
  ],
  http_request: [
    {
      kind: 'select',
      key: 'method',
      label: (t) => t('pages.server.schedules.steps.httpRequest.form.method', {}),
      data: () => mappingToSelectData(scheduleHttpMethodLabelMapping),
    },
    { kind: 'text', key: 'url', label: (t) => t('common.form.url', {}) },
    {
      kind: 'headerList',
      key: 'headers',
      label: (t) => t('pages.server.schedules.steps.httpRequest.form.headers', {}),
    },
    {
      kind: 'dynamic',
      key: 'body',
      nullable: true,
      multiline: true,
      label: (t) => t('pages.server.schedules.steps.httpRequest.form.body', {}),
    },
    { kind: 'duration', key: 'timeout', max: 60_000, label: label.timeout },
    {
      kind: 'variable',
      key: 'outputStatusInto',
      nullable: true,
      label: (t) => t('pages.server.schedules.steps.httpRequest.form.outputStatusInto', {}),
    },
    {
      kind: 'variable',
      key: 'outputBodyInto',
      nullable: true,
      label: (t) => t('pages.server.schedules.steps.httpRequest.form.outputBodyInto', {}),
    },
    {
      kind: 'switch',
      key: 'ignoreErrorStatus',
      label: (t) => t('pages.server.schedules.steps.httpRequest.form.ignoreErrorStatus', {}),
    },
    ignoreFailure,
  ],
};

export const stepWarnings: Partial<Record<StepType, Text>> = {
  restore_backup: (t) => t('pages.server.schedules.steps.restoreBackup.form.warning', {}),
  delete_backup: (t) => t('pages.server.schedules.steps.deleteBackup.form.warning', {}),
  restore_database_backup: (t) => t('pages.server.schedules.steps.restoreDatabaseBackup.form.warning', {}),
  delete_database_backup: (t) => t('pages.server.schedules.steps.deleteDatabaseBackup.form.warning', {}),
};
