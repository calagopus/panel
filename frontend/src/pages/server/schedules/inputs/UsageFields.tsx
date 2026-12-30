import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import SizeInput from '@/elements/input/SizeInput.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import {
  mappingToSelectData,
  scheduleComparatorLabelMapping,
  scheduleResourceMetricLabelMapping,
} from '@/lib/enums.ts';
import { mbToBytes } from '@/lib/format/size.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { TriggerOf } from '../types.ts';
import { SENSIBLE_USAGE_BYTES, SENSIBLE_USAGE_PERCENT } from '../lib/defaults.ts';
import { FieldErrors } from '../lib/validation.ts';

type Usage = Pick<TriggerOf<'resource_usage'>, 'metric' | 'comparator' | 'value' | 'percentage'>;

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

interface UsageFieldsProps<T extends Usage> {
  value: T;
  onChange: (value: T) => void;
  errors: FieldErrors;
}

export default function UsageFields<T extends Usage>({ value, onChange, errors }: UsageFieldsProps<T>) {
  const { t } = useTranslations();
  const limits = useServerStore((state) => state.server.limits);

  const isCpu = value.metric === 'cpu';
  const unlimited = !isCpu && limits[value.metric as 'memory' | 'disk'] === 0;

  const limitOf = (metric: Usage['metric']) => (metric === 'cpu' ? limits.cpu : mbToBytes(limits[metric]));

  const fromPercent = (metric: Usage['metric'], percent: number) => {
    const limit = limitOf(metric);
    if (metric === 'cpu') return limit > 0 ? Math.round(percent * limit) / 100 : percent;

    const bytes = (percent / 100) * limit;
    const step = bytes >= GIB ? GIB / 8 : MIB;
    return Math.floor(bytes / step) * step || SENSIBLE_USAGE_BYTES;
  };
  const toPercent = (metric: Usage['metric'], absolute: number) => {
    const limit = limitOf(metric);
    const percent = limit > 0 ? Math.round((absolute / limit) * 1000) / 10 : metric === 'cpu' ? absolute : 0;

    return Math.min(percent, 100) || SENSIBLE_USAGE_PERCENT;
  };

  const setMetric = (metric: Usage['metric']) => {
    const sameUnit = value.percentage || isCpu === (metric === 'cpu');
    onChange({ ...value, metric, value: sameUnit ? value.value : fromPercent(metric, SENSIBLE_USAGE_PERCENT) });
  };

  const setPercentage = (percentage: boolean) =>
    onChange({
      ...value,
      percentage,
      value: percentage ? toPercent(value.metric, value.value) : fromPercent(value.metric, value.value),
    });

  return (
    <Stack gap='sm'>
      <Select
        withAsterisk
        label={t('pages.server.schedules.condition.metric', {})}
        data={mappingToSelectData(scheduleResourceMetricLabelMapping)}
        value={value.metric}
        onChange={(metric) => metric && setMetric(metric as Usage['metric'])}
      />
      <Select
        withAsterisk
        label={t('pages.server.schedules.form.comparator', {})}
        data={mappingToSelectData(scheduleComparatorLabelMapping)}
        value={value.comparator}
        onChange={(comparator) => comparator && onChange({ ...value, comparator: comparator as Usage['comparator'] })}
      />
      {isCpu || value.percentage ? (
        <NumberInput
          withAsterisk
          label={t('pages.server.schedules.form.value', {})}
          min={0}
          max={value.percentage ? 100 : undefined}
          suffix='%'
          restoreOnEmptyBlur
          value={value.value}
          error={errors('value')}
          onChange={(next) => next !== '' && onChange({ ...value, value: Number(next) || 0 })}
        />
      ) : (
        <SizeInput
          withAsterisk
          label={t('pages.server.schedules.form.value', {})}
          mode='b'
          min={0}
          restoreOnEmptyBlur
          value={value.value}
          error={errors('value')}
          onChange={(next) => next !== '' && onChange({ ...value, value: Math.max(next, 0) })}
        />
      )}
      <Switch
        label={t('pages.server.schedules.form.percentOfLimit', {})}
        description={
          unlimited
            ? t('pages.server.schedules.preCondition.percentNoLimit', {})
            : isCpu
              ? t('pages.server.schedules.preCondition.cpuPercentOfLimitHint', {})
              : t('pages.server.schedules.preCondition.percentOfLimitHint', {})
        }
        disabled={unlimited && !value.percentage}
        checked={value.percentage}
        onChange={(e) => setPercentage(e.currentTarget.checked)}
      />
    </Stack>
  );
}
