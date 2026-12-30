import { faArrowLeft, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import equal from 'fast-deep-equal';
import { ReactNode, useEffect, useState } from 'react';
import { z } from 'zod';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Icon, { IconLike } from '@/elements/data-display/Icon.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import Title from '@/elements/typography/Title.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { FieldErrors, fieldErrors, noErrors } from '../lib/validation.ts';

interface PanelProps {
  title: string;
  icon: IconLike;
  onClose: () => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function Panel({ title, icon, onClose, headerActions, children }: PanelProps) {
  const { t } = useTranslations();

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex items-center gap-2'>
        <Icon icon={icon} className='text-(--mantine-color-dimmed)' />
        <Title order={3} size='h4' className='flex-1 min-w-0 truncate'>
          {title}
        </Title>
        {headerActions}
        <ActionIcon
          data-autofocus
          variant='subtle'
          color='gray'
          aria-label={t('common.button.close', {})}
          onClick={onClose}
        >
          <FontAwesomeIcon icon={faXmark} />
        </ActionIcon>
      </div>
      {children}
    </div>
  );
}

export function DeleteAction({ onClick }: { onClick: () => void }) {
  const { t } = useTranslations();

  return (
    <Tooltip label={t('common.button.delete', {})}>
      <ActionIcon variant='subtle' color='red' aria-label={t('common.button.delete', {})} onClick={onClick}>
        <FontAwesomeIcon icon={faTrash} />
      </ActionIcon>
    </Tooltip>
  );
}

export function ChangeTypeButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslations();

  return (
    <Button
      size='xs'
      variant='default'
      className='self-start'
      leftSection={<FontAwesomeIcon icon={faArrowLeft} />}
      onClick={onClick}
    >
      {t('pages.server.schedules.editor.inspector.changeType', {})}
    </Button>
  );
}

interface DraftFormProps<T> {
  saved: T | null;
  initial: T;
  schema: z.ZodType<unknown>;
  readOnly: boolean;
  onSave: (value: T) => Promise<unknown>;
  onDirtyChange: (dirty: boolean) => void;
  children: (draft: T, setDraft: (draft: T) => void, errors: FieldErrors) => ReactNode;
}

export function DraftForm<T>({ saved, initial, schema, readOnly, onSave, onDirtyChange, children }: DraftFormProps<T>) {
  const { t } = useTranslations();
  const [draft, setDraft] = useState(initial);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);

  const dirty = !readOnly && !equal(draft, saved ?? initial);
  const canSave = saved === null || dirty;
  const result = schema.safeParse(draft);
  const errors = attempted ? fieldErrors(result.error) : noErrors;

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const submit = async () => {
    setAttempted(true);
    if (readOnly || !result.success || !canSave || saving) return;

    setSaving(true);
    await onSave(draft).finally(() => setSaving(false));
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <fieldset disabled={readOnly || saving} className='m-0 min-w-0 border-0 p-0'>
        {children(draft, setDraft, errors)}
      </fieldset>

      {!readOnly && (
        <div className='sticky bottom-(--inspector-inset,0px) z-2 -mx-4 -mb-4 mt-4 flex gap-2 border-t border-(--mantine-color-default-border) bg-(--inspector-background,var(--mantine-color-body)) px-4 py-3'>
          <Button type='submit' loading={saving} disabled={!canSave}>
            {saved === null ? t('common.button.add', {}) : t('common.button.save', {})}
          </Button>
          {saved !== null && dirty && (
            <Button
              variant='default'
              disabled={saving}
              onClick={() => {
                setDraft(saved);
                setAttempted(false);
              }}
            >
              {t('common.button.discard', {})}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
