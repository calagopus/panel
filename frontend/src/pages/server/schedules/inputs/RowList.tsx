import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Input } from '@mantine/core';
import { ReactNode } from 'react';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface RowListProps<T> {
  label: string;
  description?: ReactNode;
  error?: ReactNode;
  addLabel: string;
  rows: T[];
  createRow: () => T;
  onChange: (rows: T[]) => void;
  max?: number;
  required?: boolean;
  children: (row: T, update: (row: T) => void, index: number) => ReactNode;
}

export default function RowList<T>({
  label,
  description,
  error,
  addLabel,
  rows,
  createRow,
  onChange,
  max,
  required = false,
  children,
}: RowListProps<T>) {
  const { t } = useTranslations();

  return (
    <Input.Wrapper label={label} description={description} error={error} withAsterisk={required} labelElement='div'>
      <div className='flex flex-col gap-2 my-1'>
        {rows.map((row, index) => (
          <div key={index} className='flex items-start gap-2'>
            <div className='flex-1 min-w-0'>
              {children(row, (next) => onChange(rows.map((r, i) => (i === index ? next : r))), index)}
            </div>
            <ActionIcon
              size='input-sm'
              variant='subtle'
              color='red'
              aria-label={t('common.button.remove', {})}
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            >
              <FontAwesomeIcon icon={faTrash} />
            </ActionIcon>
          </div>
        ))}
        <Button
          size='xs'
          variant='default'
          className='self-start'
          disabled={max !== undefined && rows.length >= max}
          leftSection={<FontAwesomeIcon icon={faPlus} />}
          onClick={() => onChange([...rows, createRow()])}
        >
          {addLabel}
        </Button>
      </div>
    </Input.Wrapper>
  );
}
