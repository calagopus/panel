import TextInput from '@/elements/input/TextInput.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { StepActionOf } from '../types.ts';
import { FieldErrors } from '../lib/validation.ts';
import RowList from './RowList.tsx';

export type RenamePair = StepActionOf<'rename_files'>['files'][number];

interface RenameListProps {
  label: string;
  description?: string;
  rows: RenamePair[];
  onChange: (rows: RenamePair[]) => void;
  errors: FieldErrors;
  error?: string;
}

export default function RenameList({ label, description, rows, onChange, errors, error }: RenameListProps) {
  const { t } = useTranslations();

  return (
    <RowList<RenamePair>
      required
      label={label}
      description={description}
      error={error}
      addLabel={t('pages.server.schedules.button.addFile', {})}
      rows={rows}
      createRow={() => ({ from: '', to: '' })}
      onChange={onChange}
    >
      {(row, update, index) => (
        <div className='grid grid-cols-2 gap-2'>
          <TextInput
            aria-label={t('pages.server.schedules.steps.renameFiles.form.from', {})}
            placeholder={t('pages.server.schedules.steps.renameFiles.form.from', {})}
            value={row.from}
            error={errors(`${index}.from`)}
            onChange={(e) => update({ ...row, from: e.currentTarget.value })}
          />
          <TextInput
            aria-label={t('pages.server.schedules.steps.renameFiles.form.to', {})}
            placeholder={t('pages.server.schedules.steps.renameFiles.form.to', {})}
            value={row.to}
            error={errors(`${index}.to`)}
            onChange={(e) => update({ ...row, to: e.currentTarget.value })}
          />
        </div>
      )}
    </RowList>
  );
}
