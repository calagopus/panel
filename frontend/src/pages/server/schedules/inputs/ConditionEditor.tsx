import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Select from '@/elements/input/Select.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import {
  mappingToSelectData,
  scheduleComparatorLabelMapping,
  scheduleConditionLabelMapping,
  serverPowerStateLabelMapping,
} from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Condition, ConditionType, Variable } from '../types.ts';
import { canConvertTo, convertCondition, isCombining } from '../lib/conditions.ts';
import { defaultCondition } from '../lib/defaults.ts';
import { FieldErrors, nestErrors } from '../lib/validation.ts';
import DurationInput from './DurationInput.tsx';
import DynamicInput from './DynamicInput.tsx';
import UsageFields from './UsageFields.tsx';
import VariableInput from './VariableInput.tsx';

const NO_VARIABLE: Variable = { variable: '' };

function comparedValue(condition: Condition) {
  switch (condition.type) {
    case 'variable_equals':
      return { key: 'equals', value: condition.equals } as const;
    case 'variable_contains':
      return { key: 'contains', value: condition.contains } as const;
    case 'variable_starts_with':
      return { key: 'startsWith', value: condition.startsWith } as const;
    case 'variable_ends_with':
      return { key: 'endsWith', value: condition.endsWith } as const;
    default:
      return null;
  }
}

interface ConditionEditorProps {
  value: Condition;
  onChange: (value: Condition) => void;
  errors: FieldErrors;
  onRemove?: () => void;
  depth?: number;
  noneLabel?: string;
}

export default function ConditionEditor({
  value,
  onChange,
  errors,
  onRemove,
  depth = 0,
  noneLabel,
}: ConditionEditorProps) {
  const { t } = useTranslations();
  const nested = depth > 0;

  const options = mappingToSelectData(scheduleConditionLabelMapping)
    .filter((option) => !nested || option.value !== 'none' || value.type === 'none')
    .filter((option) => canConvertTo(value, option.value as ConditionType, depth))
    .map((option) =>
      option.value === 'none'
        ? { ...option, label: noneLabel ?? t('pages.server.schedules.condition.alwaysTrue', {}) }
        : option,
    );
  const types = [
    ...options.filter((option) => option.value === 'none'),
    {
      group: t('pages.server.schedules.condition.group.check', {}),
      items: options.filter((option) => option.value !== 'none' && !isCombining(option.value)),
    },
    {
      group: t('pages.server.schedules.condition.group.combine', {}),
      items: options.filter((option) => isCombining(option.value)),
    },
  ].filter((entry) => !('items' in entry) || entry.items.length > 0);

  const compared = comparedValue(value);

  return (
    <Stack gap='sm'>
      <div className='flex items-end gap-2'>
        <Select
          className='flex-1 min-w-0'
          label={nested ? undefined : t('pages.server.schedules.form.conditionType', {})}
          aria-label={t('pages.server.schedules.form.conditionType', {})}
          data={types}
          value={value.type}
          onChange={(type) => type && type !== value.type && onChange(convertCondition(value, type as ConditionType))}
        />
        {onRemove && (
          <ActionIcon
            size='input-sm'
            variant='subtle'
            color='red'
            aria-label={t('common.button.remove', {})}
            onClick={onRemove}
          >
            <FontAwesomeIcon icon={faTrash} />
          </ActionIcon>
        )}
      </div>

      {(value.type === 'and' || value.type === 'or') && (
        <div className='flex flex-col gap-4 border-l-2 border-(--mantine-color-default-border) pl-3'>
          {value.conditions.length === 0 && (
            <Text size='sm' c='yellow'>
              {value.type === 'and'
                ? t('pages.server.schedules.condition.emptyAll', {})
                : t('pages.server.schedules.condition.emptyAny', {})}
            </Text>
          )}
          {value.conditions.map((condition, index) => (
            <ConditionEditor
              key={index}
              depth={depth + 1}
              value={condition}
              errors={nestErrors(errors, `conditions.${index}`)}
              onChange={(next) =>
                onChange({ ...value, conditions: value.conditions.map((c, i) => (i === index ? next : c)) })
              }
              onRemove={() => onChange({ ...value, conditions: value.conditions.filter((_, i) => i !== index) })}
            />
          ))}
          <Button
            size='xs'
            variant='default'
            className='self-start'
            leftSection={<FontAwesomeIcon icon={faPlus} />}
            onClick={() => onChange({ ...value, conditions: [...value.conditions, defaultCondition] })}
          >
            {t('pages.server.schedules.button.addCondition', {})}
          </Button>
        </div>
      )}

      {value.type === 'not' && (
        <div className='border-l-2 border-(--mantine-color-red-filled) pl-3'>
          <ConditionEditor
            depth={depth + 1}
            value={value.condition}
            errors={nestErrors(errors, 'condition')}
            onChange={(condition) => onChange({ ...value, condition })}
          />
        </div>
      )}

      {value.type === 'server_state' && (
        <Select
          withAsterisk
          label={t('pages.server.schedules.form.serverState', {})}
          data={mappingToSelectData(serverPowerStateLabelMapping)}
          value={value.state}
          onChange={(state) => state && onChange({ ...value, state: state as typeof value.state })}
        />
      )}

      {value.type === 'uptime' && (
        <>
          <Select
            withAsterisk
            label={t('pages.server.schedules.form.comparator', {})}
            data={mappingToSelectData(scheduleComparatorLabelMapping)}
            value={value.comparator}
            onChange={(comparator) =>
              comparator && onChange({ ...value, comparator: comparator as typeof value.comparator })
            }
          />
          <DurationInput
            label={t('pages.server.schedules.form.uptime', {})}
            value={value.value}
            error={errors('value')}
            onChange={(next) => onChange({ ...value, value: next })}
          />
        </>
      )}

      {value.type === 'resource_usage' && <UsageFields value={value} errors={errors} onChange={onChange} />}

      {value.type === 'file_exists' && (
        <TextInput
          withAsterisk
          label={t('common.form.filePath', {})}
          maxLength={255}
          value={value.file}
          error={errors('file')}
          onChange={(e) => onChange({ ...value, file: e.currentTarget.value })}
        />
      )}

      {'variable' in value && (
        <VariableInput
          label={t('pages.server.schedules.condition.variable', {})}
          value={value.variable}
          error={errors('variable')}
          onChange={(variable) => onChange({ ...value, variable: variable ?? NO_VARIABLE })}
        />
      )}

      {compared && (
        <DynamicInput
          key={compared.key}
          label={t(`pages.server.schedules.condition.${compared.key}`, {})}
          value={compared.value}
          error={errors(compared.key)}
          onChange={(next) => onChange({ ...value, [compared.key]: next ?? '' } as Condition)}
        />
      )}
    </Stack>
  );
}
