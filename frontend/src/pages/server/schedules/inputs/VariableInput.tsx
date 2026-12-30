import { ReactNode } from 'react';
import Autocomplete from '@/elements/input/Autocomplete.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Variable } from '../types.ts';
import { useKnownVariables } from './useKnownVariables.ts';

interface VariableInputProps {
  label: ReactNode;
  value: Variable | null;
  onChange: (value: Variable | null) => void;
  output?: boolean;
  nullable?: boolean;
  description?: ReactNode;
  error?: ReactNode;
}

export default function VariableInput({
  label,
  value,
  onChange,
  output = false,
  nullable = false,
  description,
  error,
}: VariableInputProps) {
  const { t } = useTranslations();
  const variables = useKnownVariables();

  return (
    <Autocomplete
      label={label}
      withAsterisk={!nullable}
      description={
        description ??
        (output
          ? t('elements.scheduleDynamicInput.writeVariable', {})
          : t('elements.scheduleDynamicInput.enterVariable', {}))
      }
      placeholder={
        nullable
          ? t('elements.scheduleDynamicInput.optionalPlaceholder', {})
          : t('elements.scheduleDynamicInput.variable', {})
      }
      data={variables}
      maxLength={255}
      value={value?.variable ?? ''}
      error={error}
      onChange={(variable) => onChange(nullable && variable === '' ? null : { variable })}
    />
  );
}
