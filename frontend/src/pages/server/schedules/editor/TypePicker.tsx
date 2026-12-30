import { faSearch } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import UnstyledButton from '@/elements/buttons/UnstyledButton.tsx';
import Icon, { IconLike } from '@/elements/data-display/Icon.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export interface PickerOption<T extends string> {
  value: T;
  label: string;
  icon: IconLike;
  description?: string;
  unavailable?: string | null;
}

interface TypePickerProps<T extends string> {
  groups: { label?: string; options: PickerOption<T>[] }[];
  onPick: (value: T) => void;
  searchable?: boolean;
}

export default function TypePicker<T extends string>({ groups, onPick, searchable = false }: TypePickerProps<T>) {
  const { t } = useTranslations();
  const [search, setSearch] = useState('');

  const needle = search.trim().toLowerCase();
  const visible = groups
    .map((group) => ({
      ...group,
      options: group.options.filter((option) =>
        `${option.label} ${option.description ?? ''}`.toLowerCase().includes(needle),
      ),
    }))
    .filter((group) => group.options.length > 0);

  return (
    <Stack gap='sm'>
      {searchable && (
        <TextInput
          autoFocus
          aria-label={t('pages.server.schedules.editor.inspector.searchSteps', {})}
          placeholder={t('pages.server.schedules.editor.inspector.searchSteps', {})}
          leftSection={<FontAwesomeIcon icon={faSearch} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
      )}

      {visible.length === 0 && (
        <Text size='sm' c='dimmed'>
          {t('pages.server.schedules.editor.inspector.noSteps', {})}
        </Text>
      )}

      {visible.map((group, index) => (
        <div key={group.label ?? index}>
          {group.label && (
            <Text size='sm' fw={600} mb={4}>
              {group.label}
            </Text>
          )}
          <div className='flex flex-col'>
            {group.options.map((option) => (
              <UnstyledButton
                key={option.value}
                type='button'
                disabled={!!option.unavailable}
                className='flex! items-start gap-3 rounded-md p-2! enabled:hover:bg-(--mantine-color-default-hover)! disabled:cursor-not-allowed'
                onClick={() => onPick(option.value)}
              >
                <Icon icon={option.icon} className='mt-1 w-4! shrink-0 text-(--mantine-color-dimmed)' />
                <div className='min-w-0'>
                  <Text size='sm' fw={500} c={option.unavailable ? 'dimmed' : undefined}>
                    {option.label}
                  </Text>
                  {(option.unavailable || option.description) && (
                    <Text size='xs' c={option.unavailable ? 'yellow' : 'dimmed'}>
                      {option.unavailable || option.description}
                    </Text>
                  )}
                </div>
              </UnstyledButton>
            ))}
          </div>
        </div>
      ))}
    </Stack>
  );
}
