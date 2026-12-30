import TextInput from '@/elements/input/TextInput.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { StepActionOf } from '../types.ts';
import { FieldErrors } from '../lib/validation.ts';
import DynamicInput from './DynamicInput.tsx';
import RowList from './RowList.tsx';

export type HttpHeader = StepActionOf<'http_request'>['headers'][number];

const MAX_HEADERS = 32;

interface HeaderListProps {
  label: string;
  description?: string;
  rows: HttpHeader[];
  onChange: (rows: HttpHeader[]) => void;
  errors: FieldErrors;
  error?: string;
}

export default function HeaderList({ label, description, rows, onChange, errors, error }: HeaderListProps) {
  const { t } = useTranslations();

  return (
    <RowList<HttpHeader>
      label={label}
      description={description}
      error={error}
      max={MAX_HEADERS}
      addLabel={t('pages.server.schedules.button.addHeader', {})}
      rows={rows}
      createRow={() => ({ name: '', value: '' })}
      onChange={onChange}
    >
      {(row, update, index) => (
        <div className='flex flex-col gap-2'>
          <TextInput
            withAsterisk
            label={t('pages.server.schedules.steps.httpRequest.form.headerName', {})}
            maxLength={128}
            value={row.name}
            error={errors(`${index}.name`)}
            onChange={(e) => update({ ...row, name: e.currentTarget.value })}
          />
          <DynamicInput
            label={t('pages.server.schedules.steps.httpRequest.form.headerValue', {})}
            value={row.value}
            error={errors(`${index}.value`)}
            onChange={(next) => update({ ...row, value: next ?? '' })}
          />
        </div>
      )}
    </RowList>
  );
}
