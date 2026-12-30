import { ReactNode, useState } from 'react';
import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const unitFactors = { milliseconds: 1, seconds: 1000, minutes: 60_000, hours: 3_600_000 } as const;
type DurationUnit = keyof typeof unitFactors;

const bestUnit = (value: number): DurationUnit =>
  value === 0
    ? 'seconds'
    : ((['hours', 'minutes', 'seconds'] as const).find((unit) => value % unitFactors[unit] === 0) ?? 'milliseconds');

interface DurationInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  wholeSeconds?: boolean;
  description?: ReactNode;
  error?: ReactNode;
}

export default function DurationInput({
  label,
  value,
  onChange,
  min = 0,
  max,
  wholeSeconds = false,
  description,
  error,
}: DurationInputProps) {
  const { t } = useTranslations();
  const [unit, setUnit] = useState(() => bestUnit(value));
  const [typed, setTyped] = useState<{ amount: number | string; result: number } | null>(null);

  const units = (Object.keys(unitFactors) as DurationUnit[]).filter(
    (candidate) => !wholeSeconds || candidate !== 'milliseconds',
  );

  const setAmount = (amount: number, nextUnit: DurationUnit) => {
    const precision = wholeSeconds ? 1000 : 1;
    const next = Math.round((amount * unitFactors[nextUnit]) / precision) * precision;
    const result = Math.min(Math.max(next, min), max ?? Number.MAX_SAFE_INTEGER);
    onChange(result);

    return result;
  };

  return (
    <div className='flex items-end gap-2' onBlur={() => setTyped(null)}>
      <NumberInput
        className='flex-1 min-w-0'
        withAsterisk
        label={label}
        description={description}
        error={error}
        min={0}
        decimalScale={3}
        restoreOnEmptyBlur
        value={typed?.result === value ? typed.amount : value / unitFactors[unit]}
        onChange={(amount) => {
          if (amount !== '') setTyped({ amount, result: setAmount(Number(amount) || 0, unit) });
        }}
      />
      <Select
        className='w-36'
        aria-label={t('pages.server.schedules.form.unit', {})}
        data={units.map((candidate) => ({
          value: candidate,
          label: t(`pages.server.schedules.unit.${candidate}`, {}),
        }))}
        value={unit}
        onChange={(next) => {
          if (!next) return;
          const amount = value / unitFactors[unit];
          setUnit(next as DurationUnit);
          setAmount(amount, next as DurationUnit);
        }}
      />
    </div>
  );
}
