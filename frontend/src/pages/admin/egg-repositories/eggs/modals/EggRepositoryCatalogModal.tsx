import { faBook, faCheck, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Combobox, ModalProps, useCombobox, useModalsStack } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import getAllEggRepositoryEggs from '@/api/admin/egg-repositories/eggs/getAllEggRepositoryEggs.ts';
import installEgg from '@/api/admin/egg-repositories/eggs/installEgg.ts';
import Button from '@/elements/buttons/Button.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import FieldActions from '@/elements/input/FieldActions.tsx';
import NestSelect from '@/elements/input/NestSelect.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import Kbd from '@/elements/typography/Kbd.tsx';
import Text from '@/elements/typography/Text.tsx';
import { isInstalledEggUpdateAvailable } from '@/lib/domain/egg.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import {
  adminEggRepositoryCatalogEggSchema,
  adminEggRepositoryCatalogInstallSchema,
} from '@/lib/schemas/admin/eggRepositories.ts';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import NestCreateModal from '@/pages/admin/nests/modals/NestCreateModal.tsx';
import { nestCreateAction } from '@/pages/admin/nests/nestCreateAction.tsx';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import EggRepositoryEggDrawer from '../drawers/EggRepositoryEggDrawer.tsx';

type CatalogEgg = z.infer<typeof adminEggRepositoryCatalogEggSchema>;
type Nest = z.infer<typeof adminNestSchema>;
type InstallFormValues = z.infer<typeof adminEggRepositoryCatalogInstallSchema>;

export interface EggRepositoryCatalogInstallResult {
  egg: z.infer<typeof adminEggSchema>;
  nest: Nest;
  created: boolean;
}

export default function EggRepositoryCatalogModal({
  nest,
  confirmLabel,
  onInstalled,
  ...props
}: ModalProps & {
  nest?: Nest;
  confirmLabel?: string;
  onInstalled?: (result: EggRepositoryCatalogInstallResult) => void;
}) {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const stack = useModalsStack(['catalog', 'nest']);
  const combobox = useCombobox();

  const [selected, setSelected] = useState<CatalogEgg | null>(null);
  const [chosenNest, setChosenNest] = useState<Nest | null>(null);
  const [createdNests, setCreatedNests] = useState<Nest[]>([]);
  const [readmeOpen, setReadmeOpen] = useState(false);

  const { data, loading, error, search, debouncedSearch, setSearch } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.eggRepositories.eggsUnscoped(),
    fetcher: (page, search) => getAllEggRepositoryEggs(page, search),
    modifyParams: false,
    canRequest: props.opened,
  });

  const items = data?.data ?? [];

  useEffect(() => {
    if (props.opened) {
      stack.open('catalog');
      combobox.openDropdown();
    } else {
      stack.closeAll();
      setSelected(null);
      setChosenNest(null);
      setReadmeOpen(false);
      setSearch('');
    }
  }, [props.opened]);

  useEffect(() => {
    if (props.opened) combobox.selectFirstOption();
  }, [props.opened, items.map((item) => item.egg.uuid).join('|')]);

  const defaultNest = selected?.egg.eggRepository.defaultNest ?? null;
  const targetNest = nest ?? chosenNest ?? defaultNest;
  const isEmpty = !loading && !error && !debouncedSearch && data?.total === 0;

  const {
    form,
    handleClose,
    handleSubmit,
    loading: installing,
  } = useModalForm<InstallFormValues>({
    initialValues: { nestUuid: '', name: '' },
    schema: adminEggRepositoryCatalogInstallSchema,
    onClose: props.onClose,
    onSubmit: async ({ nestUuid, name }) => {
      if (!selected || !targetNest) {
        return;
      }

      const { egg, created } = await installEgg(
        selected.egg.eggRepository.uuid,
        selected.egg.uuid,
        nestUuid,
        name !== selected.egg.exportedEgg.name ? name : undefined,
      );

      queryClient.invalidateQueries({ queryKey: queryKeys.admin.nests.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.eggs.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.eggRepositories.eggsUnscoped() });

      addToast(
        created
          ? t('pages.admin.eggRepositories.tabs.eggs.page.toast.installed', { eggs: tItem('egg', 1) })
          : t('pages.admin.eggRepositories.tabs.eggs.page.toast.alreadyInstalled', { nest: targetNest.name }),
        'success',
      );

      onInstalled?.({ egg, nest: targetNest, created });
    },
  });

  const selectNest = (next: Nest | null) => {
    setChosenNest(next);
    form.setFieldValue('nestUuid', next?.uuid ?? '');
  };

  const selectAddedNest = (added: Nest) => {
    setCreatedNests((prev) => [...prev, added]);
    selectNest(added);
  };

  return (
    <>
      <Modal.Stack>
        <Modal
          {...props}
          {...stack.register('catalog')}
          onClose={handleClose}
          withCloseButton={false}
          padding={0}
          size='lg'
          transitionProps={{ transition: 'pop', duration: 150, onEntered: () => combobox.selectFirstOption() }}
        >
          <Combobox
            store={combobox}
            onOptionSubmit={(value) => {
              const item = items.find((item) => item.egg.uuid === value) ?? null;
              setSelected(item);
              form.setValues({
                name: item?.egg.exportedEgg.name ?? '',
                nestUuid: (nest ?? chosenNest ?? item?.egg.eggRepository.defaultNest)?.uuid ?? '',
              });
            }}
            size='lg'
            withinPortal={false}
          >
            <div className='p-3 border-b border-(--mantine-color-default-border)'>
              <Combobox.Search
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') handleClose();
                }}
                placeholder={t('pages.admin.eggRepositories.tabs.eggs.page.modal.catalog.searchPlaceholder', {})}
                leftSection={<FontAwesomeIcon icon={faMagnifyingGlass} size='sm' />}
                rightSection={loading ? <Spinner size={14} /> : undefined}
                data-autofocus
                styles={{
                  input: {
                    margin: 0,
                    width: '100%',
                    border: 'calc(0.0625rem * var(--mantine-scale)) solid var(--input-bd)',
                    backgroundColor: 'var(--input-bg)',
                    borderRadius: 'var(--input-radius)',
                  },
                }}
              />
            </div>

            <div className='max-h-96 overflow-y-auto p-2'>
              <Combobox.Options>
                {items.length === 0 && (
                  <Combobox.Empty>
                    {isEmpty
                      ? t('pages.admin.eggRepositories.tabs.eggs.page.modal.catalog.noEggs', {})
                      : t('elements.selectInput.noResults', {})}
                  </Combobox.Empty>
                )}

                {items.map((item, index) => (
                  <Combobox.Option
                    key={item.egg.uuid}
                    value={item.egg.uuid}
                    selected={index === combobox.selectedOptionIndex}
                    onMouseMove={() => combobox.selectOption(index)}
                  >
                    <Group gap='sm' wrap='nowrap' align='flex-start'>
                      <div className='flex flex-col min-w-0 flex-1'>
                        <Group gap='xs' wrap='nowrap'>
                          <Text size='sm' fw={500} truncate>
                            {item.egg.exportedEgg.name}
                          </Text>
                          <Badge size='xs' variant='light' className='shrink-0'>
                            {item.egg.eggRepository.name}
                          </Badge>
                        </Group>
                        <Text size='xs' c='dimmed' lineClamp={1}>
                          {item.egg.exportedEgg.description || item.egg.exportedEgg.author}
                        </Text>
                      </div>
                      {item.installedEggs.map((installed) => (
                        <Badge
                          key={installed.uuid}
                          size='xs'
                          variant='light'
                          color={isInstalledEggUpdateAvailable(item.egg.hash, installed) ? 'yellow' : 'green'}
                          className='shrink-0'
                        >
                          {installed.nest.name}
                        </Badge>
                      ))}
                      {selected?.egg.uuid === item.egg.uuid && (
                        <FontAwesomeIcon icon={faCheck} className='shrink-0 mt-1 text-(--mantine-color-blue-5)' />
                      )}
                    </Group>
                  </Combobox.Option>
                ))}
              </Combobox.Options>

              {data && data.total > items.length && (
                <Text size='xs' c='dimmed' ta='center' py='xs'>
                  {t('pages.admin.eggRepositories.tabs.eggs.page.modal.catalog.moreResults', {
                    shown: String(items.length),
                    total: String(data.total),
                  })}
                </Text>
              )}
            </div>
          </Combobox>

          <form
            className='border-t border-(--mantine-color-default-border) px-4 py-3'
            onSubmit={(e) => {
              e.stopPropagation();
              handleSubmit(e);
            }}
          >
            {!selected ? (
              <Group gap='md' wrap='wrap'>
                <Group gap={4}>
                  <Kbd size='xs'>↑</Kbd>
                  <Kbd size='xs'>↓</Kbd>
                  <Text size='xs' c='dimmed'>
                    {t('elements.quickActions.hint.navigate', {})}
                  </Text>
                </Group>
                <Group gap={4}>
                  <Kbd size='xs'>Enter</Kbd>
                  <Text size='xs' c='dimmed'>
                    {t('elements.quickActions.hint.select', {})}
                  </Text>
                </Group>
                <Group gap={4}>
                  <Kbd size='xs'>Esc</Kbd>
                  <Text size='xs' c='dimmed'>
                    {t('elements.quickActions.hint.close', {})}
                  </Text>
                </Group>
              </Group>
            ) : (
              <Stack gap='xs'>
                <Group justify='space-between' wrap='nowrap'>
                  <Text size='sm' truncate>
                    {t('pages.admin.eggRepositories.tabs.eggs.page.modal.catalog.selected', {
                      egg: selected.egg.exportedEgg.name,
                    }).md()}
                  </Text>
                  <Button
                    variant='subtle'
                    size='compact-sm'
                    leftSection={<FontAwesomeIcon icon={faBook} />}
                    onClick={() => setReadmeOpen(true)}
                  >
                    {t('pages.admin.eggLibrary.button.readme', {})}
                  </Button>
                </Group>

                <TextInput
                  withAsterisk
                  label={t('common.form.name', {})}
                  placeholder={selected.egg.exportedEgg.name}
                  {...form.getInputProps('name')}
                />

                {nest ? (
                  <Text size='sm'>
                    {t('pages.admin.eggRepositories.tabs.eggs.page.modal.catalog.installingInto', {
                      nest: nest.name,
                    }).md()}
                  </Text>
                ) : (
                  <FieldActions
                    target='admin.eggRepositories.installNest'
                    actions={[nestCreateAction(t, () => stack.open('nest'))]}
                    onSelect={selectAddedNest}
                  >
                    <NestSelect
                      withAsterisk
                      label={t('common.form.nest', {})}
                      value={form.values.nestUuid || null}
                      onChange={(_uuid, next) => selectNest(next)}
                      error={form.errors.nestUuid}
                      includeItems={[...(defaultNest ? [defaultNest] : []), ...createdNests]}
                    />
                  </FieldActions>
                )}
              </Stack>
            )}

            <FormModalFooter
              submitLabel={confirmLabel ?? t('common.button.install', {})}
              loading={installing}
              disabled={!selected || !form.isValid()}
              onClose={handleClose}
            />
          </form>
        </Modal>

        <NestCreateModal
          {...stack.register('nest')}
          onCreated={(created) => {
            selectAddedNest(created);
            stack.close('nest');
          }}
        />
      </Modal.Stack>

      <EggRepositoryEggDrawer
        eggRepository={null}
        egg={selected?.egg ?? null}
        opened={readmeOpen}
        onClose={() => setReadmeOpen(false)}
        zIndex={400}
      />
    </>
  );
}
