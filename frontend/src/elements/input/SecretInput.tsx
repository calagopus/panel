import { faLock, faRotateLeft, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { TextareaProps, TextInputProps } from '@mantine/core';
import { ChangeEvent, forwardRef, ReactNode, Ref } from 'react';
import { makeComponentHookable } from 'shared';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import PasswordInput, { type PasswordInputProps } from '@/elements/input/PasswordInput.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export type SecretInputKind = 'password' | 'text' | 'textarea';

export interface SecretInputProps extends Omit<PasswordInputProps, 'value' | 'defaultValue' | 'onChange'> {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (event: ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => void;
  kind?: SecretInputKind;
  rows?: number;
  stored?: boolean;
  cleared?: boolean;
  onClearedChange?: (cleared: boolean) => void;
}

function SecretAction({ label, icon, onClick }: { label: string; icon: typeof faTrash; onClick: () => void }) {
  return (
    <Tooltip label={label} withArrow>
      <ActionIcon variant='subtle' color='gray' aria-label={label} onClick={onClick}>
        <FontAwesomeIcon icon={icon} />
      </ActionIcon>
    </Tooltip>
  );
}

const SecretInput = forwardRef<HTMLInputElement, SecretInputProps>(
  (
    {
      value,
      defaultValue,
      kind = 'password',
      rows,
      stored = false,
      cleared = false,
      onClearedChange,
      description,
      placeholder,
      withGenerator,
      ...rest
    },
    ref,
  ) => {
    const { t } = useTranslations();

    if (stored && cleared) {
      return (
        <TextInput
          className={rest.className}
          label={rest.label}
          description={description}
          error={rest.error}
          readOnly
          value=''
          placeholder={t('common.elements.secretInput.removed', {})}
          leftSection={<FontAwesomeIcon icon={faTrash} />}
          rightSectionPointerEvents='all'
          rightSection={
            <SecretAction
              label={t('common.elements.secretInput.undoRemove', {})}
              icon={faRotateLeft}
              onClick={() => onClearedChange?.(false)}
            />
          }
        />
      );
    }

    const removeAction: ReactNode =
      stored && onClearedChange ? (
        <SecretAction
          label={t('common.elements.secretInput.remove', {})}
          icon={faTrash}
          onClick={() => onClearedChange(true)}
        />
      ) : undefined;

    const valueProps = {
      ...(value !== undefined ? { value: value ?? '' } : {}),
      ...(defaultValue !== undefined ? { defaultValue: defaultValue ?? '' } : {}),
    };
    const storedProps = stored
      ? {
          description: t('common.elements.secretInput.keepDescription', {}),
          placeholder: t('common.elements.secretInput.storedPlaceholder', {}),
          leftSection: <FontAwesomeIcon icon={faLock} />,
        }
      : { description, ...(placeholder !== undefined ? { placeholder } : {}) };

    if (kind === 'textarea') {
      return (
        <div className='relative'>
          <TextArea
            ref={ref as unknown as Ref<HTMLTextAreaElement>}
            rows={rows}
            {...(rest as TextareaProps)}
            {...valueProps}
            {...storedProps}
            leftSection={undefined}
          />
          {removeAction && <div className='absolute top-0 right-0'>{removeAction}</div>}
        </div>
      );
    }

    if (kind === 'text') {
      return (
        <TextInput
          ref={ref}
          {...(rest as TextInputProps)}
          {...valueProps}
          {...storedProps}
          rightSectionPointerEvents='all'
          rightSection={removeAction}
        />
      );
    }

    return (
      <PasswordInput
        ref={ref}
        withGenerator={withGenerator}
        actions={removeAction}
        {...rest}
        {...valueProps}
        {...storedProps}
      />
    );
  },
);

export default makeComponentHookable(SecretInput);
