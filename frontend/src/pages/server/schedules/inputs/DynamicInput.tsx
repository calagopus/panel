import { ReactNode, useState } from 'react';
import Button from '@/elements/buttons/Button.tsx';
import ServerFileInput from '@/elements/input/ServerFileInput.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { DynamicValue } from '../types.ts';
import VariableInput from './VariableInput.tsx';

interface DynamicInputProps {
  label: string;
  value: DynamicValue | null;
  onChange: (value: DynamicValue | null) => void;
  nullable?: boolean;
  multiline?: boolean;
  path?: 'file' | 'directory';
  description?: ReactNode;
  error?: ReactNode;
}

export default function DynamicInput({
  label,
  value,
  onChange,
  nullable = false,
  multiline = false,
  path,
  description,
  error,
}: DynamicInputProps) {
  const { t } = useTranslations();
  const serverUuid = useServerStore((state) => state.server.uuid);

  const [emptyAsVariable, setEmptyAsVariable] = useState(value !== null && typeof value === 'object');
  const isVariable = value === null ? emptyAsVariable : typeof value === 'object';

  const switchMode = () => {
    setEmptyAsVariable(!isVariable);
    if (value !== null) onChange(nullable ? null : isVariable ? '' : { variable: '' });
  };

  const setText = (text: string) => {
    setEmptyAsVariable(false);
    onChange(nullable && text === '' ? null : text);
  };
  const setVariable = (variable: DynamicValue | null) => {
    setEmptyAsVariable(true);
    onChange(variable);
  };

  const shared = {
    label,
    withAsterisk: !nullable,
    description,
    error,
    placeholder: nullable ? t('elements.scheduleDynamicInput.optionalPlaceholder', {}) : label,
    value: typeof value === 'string' ? value : '',
  };

  const switchText = isVariable
    ? t('pages.server.schedules.form.useText', {})
    : t('pages.server.schedules.form.useVariable', {});

  return (
    <div className='relative [&_label]:pr-28'>
      <div className='absolute right-0 -top-0.5 z-1'>
        <Tooltip
          label={
            isVariable
              ? t('elements.scheduleDynamicInput.usePlainText', {})
              : t('elements.scheduleDynamicInput.useVariable', {})
          }
        >
          <Button size='compact-xs' variant='default' aria-label={`${switchText}: ${label}`} onClick={switchMode}>
            {switchText}
          </Button>
        </Tooltip>
      </div>

      {isVariable ? (
        <VariableInput
          label={label}
          nullable={nullable}
          value={value as Exclude<DynamicValue, string> | null}
          error={error}
          onChange={setVariable}
        />
      ) : path ? (
        <ServerFileInput {...shared} serverUuid={serverUuid} mode={path} onChange={setText} />
      ) : multiline ? (
        <TextArea {...shared} autosize minRows={3} maxRows={14} onChange={(e) => setText(e.currentTarget.value)} />
      ) : (
        <TextInput {...shared} onChange={(e) => setText(e.currentTarget.value)} />
      )}
    </div>
  );
}
