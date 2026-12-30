import Alert from '@/elements/feedback/Alert.tsx';
import IgnoredFilesInput from '@/elements/input/IgnoredFilesInput.tsx';
import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { scheduleStepDescriptionMapping } from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { BackupSelector, Condition, DynamicValue, StepAction, Variable } from '../types.ts';
import BackupSelect, { BackupGroupSelect } from '../inputs/BackupSelect.tsx';
import ConditionEditor from '../inputs/ConditionEditor.tsx';
import DatabaseInstanceSelect from '../inputs/DatabaseInstanceSelect.tsx';
import DurationInput from '../inputs/DurationInput.tsx';
import DynamicInput from '../inputs/DynamicInput.tsx';
import FileSelector from '../inputs/FileSelector.tsx';
import HeaderList, { HttpHeader } from '../inputs/HeaderList.tsx';
import PowerActionSelect from '../inputs/PowerActionSelect.tsx';
import RenameList, { RenamePair } from '../inputs/RenameList.tsx';
import RowList from '../inputs/RowList.tsx';
import VariableInput from '../inputs/VariableInput.tsx';
import { StepField, stepFields, stepWarnings } from '../lib/stepFields.ts';
import { FieldErrors, nestErrors } from '../lib/validation.ts';

interface FieldProps {
  field: Exclude<StepField, { kind: 'fileSelection' }>;
  value: unknown;
  onChange: (value: unknown) => void;
  errors: FieldErrors;
}

function Field({ field, value, onChange, errors }: FieldProps) {
  const { t } = useTranslations();
  const serverUuid = useServerStore((state) => state.server.uuid);

  const label = field.label(t);
  const description = field.description?.(t);
  const error = errors(field.key);

  switch (field.kind) {
    case 'dynamic':
      return (
        <DynamicInput
          label={label}
          description={description}
          nullable={field.nullable}
          multiline={field.multiline}
          path={field.path}
          value={(value as DynamicValue | null | undefined) ?? null}
          error={error}
          onChange={(next) => onChange(next ?? (field.nullable ? null : ''))}
        />
      );
    case 'text': {
      const props = {
        withAsterisk: true,
        label,
        description,
        error,
        value: value as string,
        styles: field.monospace ? { input: { fontFamily: 'var(--mantine-font-family-monospace)' } } : undefined,
      };

      return field.multiline ? (
        <TextArea {...props} autosize minRows={3} maxRows={14} onChange={(e) => onChange(e.currentTarget.value)} />
      ) : (
        <TextInput {...props} onChange={(e) => onChange(e.currentTarget.value)} />
      );
    }
    case 'switch':
      return (
        <Switch
          label={label}
          description={description}
          checked={Boolean(value)}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
      );
    case 'select':
      return (
        <Select
          withAsterisk
          label={label}
          description={description}
          data={field.data()}
          value={value as string}
          error={error}
          onChange={(next) => next && onChange(next)}
        />
      );
    case 'powerAction':
      return <PowerActionSelect label={label} value={value as string} onChange={onChange} />;
    case 'number':
      return (
        <NumberInput
          withAsterisk
          label={label}
          description={description}
          min={field.min}
          allowDecimal={false}
          restoreOnEmptyBlur
          value={value as number}
          error={error}
          onChange={(next) => next !== '' && onChange(Number(next))}
        />
      );
    case 'duration':
      return (
        <DurationInput
          label={label}
          description={description}
          min={1}
          max={field.max}
          value={value as number}
          error={error}
          onChange={onChange}
        />
      );
    case 'variable':
      return (
        <VariableInput
          output
          label={label}
          description={description}
          nullable={field.nullable}
          value={(value as Variable | null | undefined) ?? null}
          error={error}
          onChange={onChange}
        />
      );
    case 'variableList':
      return (
        <RowList<Variable | null>
          label={label}
          description={description}
          error={error}
          addLabel={t('pages.server.schedules.button.addOutput', {})}
          rows={value as (Variable | null)[]}
          createRow={() => null}
          onChange={onChange}
        >
          {(row, update, index) => (
            <VariableInput
              output
              nullable
              label={t('pages.server.schedules.steps.matchRegex.form.outputNumber', { number: index + 1 })}
              value={row}
              onChange={update}
            />
          )}
        </RowList>
      );
    case 'condition':
      return <ConditionEditor value={value as Condition} errors={nestErrors(errors, field.key)} onChange={onChange} />;
    case 'backup':
      return (
        <BackupSelect
          label={label}
          value={value as BackupSelector}
          errors={nestErrors(errors, field.key)}
          onChange={onChange}
        />
      );
    case 'backupGroup':
      return (
        <BackupGroupSelect label={label} value={value as string | null | undefined} error={error} onChange={onChange} />
      );
    case 'databaseInstance':
      return (
        <DatabaseInstanceSelect
          label={label}
          description={description}
          placeholder={field.placeholder?.(t)}
          nullable={field.nullable}
          value={value as string | null | undefined}
          error={error}
          onChange={(next) => onChange(next ?? (field.nullable ? null : ''))}
        />
      );
    case 'ignoredFiles':
      return <IgnoredFilesInput serverUuid={serverUuid} label={label} value={value as string[]} onChange={onChange} />;
    case 'renameList':
      return (
        <RenameList
          label={label}
          description={description}
          rows={value as RenamePair[]}
          errors={nestErrors(errors, field.key)}
          error={errors(field.key, true)}
          onChange={onChange}
        />
      );
    case 'headerList':
      return (
        <HeaderList
          label={label}
          description={description}
          rows={value as HttpHeader[]}
          errors={nestErrors(errors, field.key)}
          error={errors(field.key, true)}
          onChange={onChange}
        />
      );
  }
}

interface StepFormProps {
  action: StepAction;
  onChange: (action: StepAction) => void;
  errors: FieldErrors;
}

export default function StepForm({ action, onChange, errors }: StepFormProps) {
  const { t } = useTranslations();
  const fields: StepField[] = stepFields[action.type];
  const values = action as unknown as Record<string, unknown>;
  const warning = stepWarnings[action.type]?.(t);

  return (
    <Stack>
      <Text size='sm' c='dimmed'>
        {scheduleStepDescriptionMapping[action.type]()}
      </Text>
      {warning && <Alert color='yellow'>{warning}</Alert>}
      {fields.map((field) =>
        field.kind === 'fileSelection' ? (
          (action.type === 'delete_files' || action.type === 'compress_files') && (
            <FileSelector
              key={`${action.type}-${field.key}`}
              label={field.label(t)}
              root={action.root}
              files={action.files}
              wildcards={action.wildcards}
              exclude={action.type === 'compress_files' ? action.name : undefined}
              error={errors(field.key)}
              onChange={(selection) => onChange({ ...action, ...selection })}
            />
          )
        ) : (
          <Field
            key={`${action.type}-${field.key}`}
            field={field}
            value={values[field.key]}
            errors={errors}
            onChange={(value) => onChange({ ...action, [field.key]: value } as StepAction)}
          />
        ),
      )}
    </Stack>
  );
}
