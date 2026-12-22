import {
  faChevronDown,
  faFileAlt,
  faFolder,
  faHardDrive,
  faSearch,
  faSliders,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ModalProps } from '@mantine/core';
import { startTransition, useEffect, useState } from 'react';
import { z } from 'zod';
import { useShallow } from 'zustand/react/shallow';
import searchFiles from '@/api/server/files/searchFiles.ts';
import UnstyledButton from '@/elements/buttons/UnstyledButton.tsx';
import CollapsibleSection from '@/elements/CollapsibleSection.tsx';
import SizeInput from '@/elements/input/SizeInput.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TagsInput from '@/elements/input/TagsInput.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Box from '@/elements/layout/Box.tsx';
import Collapse from '@/elements/layout/Collapse.tsx';
import Flex from '@/elements/layout/Flex.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { serverFilesSearchSchema } from '@/lib/schemas/server/files.ts';
import { ROOT_DIRECTORY } from '@/pages/server/files/tree/fileTreeData.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useFileManager, useFileManagerApi } from '@/providers/contexts/fileManagerContext.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useServerStore } from '@/stores/server.ts';

export default function FileSearchModal({ treeView = false, ...props }: ModalProps & { treeView?: boolean }) {
  const { t } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);
  const server = useServerStore((state) => state.server);
  const store = useFileManagerApi();
  const canReadContent = useServerCan('files.read-content');
  const { browsingDirectory, browsingFastDirectory, searchInfo, setSearchResults, doSelectFiles, clearActingFiles } =
    useFileManager(
      useShallow((state) => ({
        browsingDirectory: state.browsingDirectory,
        browsingFastDirectory: state.browsingFastDirectory,
        searchInfo: state.searchInfo,
        setSearchResults: state.setSearchResults,
        doSelectFiles: state.doSelectFiles,
        clearActingFiles: state.clearActingFiles,
      })),
    );

  const searchRoot = treeView ? ROOT_DIRECTORY : browsingDirectory;
  const fastDirectory = treeView || browsingFastDirectory;

  const [query, setQuery] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof serverFilesSearchSchema>>({
    initialValues: {
      pathFilter: null,
      sizeFilter: null,
      contentFilter: null,
    },
    schema: serverFilesSearchSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      const queryInclude = query ? [`**/*${query}*`] : [];
      const searchFilters = {
        ...values,
        contentFilter: canReadContent ? values.contentFilter : null,
        matchContext:
          values.contentFilter?.query && canReadContent ? { before: 1, after: 1, maxMatches: 1 } : undefined,
        pathFilter: values.pathFilter
          ? { ...values.pathFilter, include: [...values.pathFilter.include, ...queryInclude] }
          : query
            ? { include: queryInclude, exclude: [], caseInsensitive: true }
            : null,
      };

      const generation = store.getState().beginSearch();
      const isCurrent = () => {
        const state = store.getState();
        return state.searchGeneration === generation && state.externals.serverUuid === server.uuid;
      };

      let response: Awaited<ReturnType<typeof searchFiles>>;
      try {
        response = await searchFiles(server.uuid, { root: searchRoot, ...searchFilters });
      } catch (error) {
        if (isCurrent()) throw error;
        return;
      }
      if (!isCurrent()) return;

      startTransition(() => {
        setSearchResults(
          { query, root: searchRoot, filters: searchFilters },
          response.entries,
          response.contentMatches,
        );
        doSelectFiles([]);
        clearActingFiles();
      });
    },
  });

  useEffect(() => {
    if (
      form.values.contentFilter?.maxSearchSize &&
      form.values.contentFilter?.maxSearchSize > settings.server.maxFileManagerContentSearchSize
    ) {
      form.setFieldValue('contentFilter.maxSearchSize', settings.server.maxFileManagerContentSearchSize);
    }
  }, [form.values.contentFilter]);

  useEffect(() => {
    if (!props.opened) {
      return;
    }

    const seededQuery = store.getState().searchModalQuery;
    if (seededQuery !== null) {
      store.getState().setSearchModalQuery(null);
    }

    if (!searchInfo || seededQuery !== null) {
      setQuery(seededQuery ?? '');
      setShowAdvanced(false);
      form.reset();
      return;
    }

    const query = searchInfo.query ?? '';
    const queryPattern = query ? `**/*${query}*` : null;
    const pathFilter = searchInfo.filters.pathFilter;
    const rawInclude = pathFilter?.include ?? [];
    const include = queryPattern ? rawInclude.filter((pattern) => pattern !== queryPattern) : rawInclude;
    const exclude = pathFilter?.exclude ?? [];
    const hasRealPathFilter = pathFilter !== null && (include.length > 0 || exclude.length > 0);

    setQuery(query);
    form.setValues({
      pathFilter: hasRealPathFilter ? { ...pathFilter, include, exclude } : null,
      sizeFilter: searchInfo.filters.sizeFilter,
      contentFilter: searchInfo.filters.contentFilter,
    });
  }, [props.opened]);

  const activeFiltersCount = [form.values.pathFilter, form.values.contentFilter, form.values.sizeFilter].filter(
    Boolean,
  ).length;

  useEffect(() => {
    if (activeFiltersCount > 0) {
      setShowAdvanced(true);
    }
  }, [activeFiltersCount]);

  return (
    <FormModal
      title={t('pages.server.files.modal.searchFiles.title', {})}
      isDirty={isDirty}
      loading={loading}
      size='lg'
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack gap='md'>
        <TextInput
          placeholder={t('pages.server.files.modal.searchFiles.placeholder', {})}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftSection={<FontAwesomeIcon icon={faSearch} style={{ color: 'var(--mantine-color-dimmed)' }} />}
          size='md'
          data-autofocus
        />

        <UnstyledButton onClick={() => setShowAdvanced(!showAdvanced)}>
          <Flex
            align='center'
            gap='sm'
            py='xs'
            style={{
              borderRadius: 6,
              background: showAdvanced ? 'var(--mantine-color-default)' : 'transparent',
              border: `1px solid var(--mantine-color-default-border)`,
              transition: 'all 0.15s ease',
              paddingLeft: '14px',
              paddingRight: '14px',
            }}
          >
            <Box
              style={{
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 5,
                background:
                  activeFiltersCount > 0 ? 'var(--mantine-color-blue-filled)' : 'var(--mantine-color-default-hover)',
              }}
            >
              <FontAwesomeIcon
                icon={faSliders}
                size='xs'
                style={{
                  color: activeFiltersCount > 0 ? 'var(--mantine-color-white)' : 'var(--mantine-color-dimmed)',
                }}
              />
            </Box>
            <Text size='sm' c={showAdvanced ? undefined : 'dimmed'} fw={500}>
              {t('pages.server.files.modal.searchFiles.advancedFilters', {})}
            </Text>
            {activeFiltersCount > 0 && (
              <Box
                style={{
                  background: 'var(--mantine-color-blue-filled)',
                  borderRadius: 10,
                  padding: '2px 8px',
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--mantine-color-white)',
                }}
              >
                {activeFiltersCount}
              </Box>
            )}
            <Box style={{ flex: 1 }} />
            <FontAwesomeIcon
              icon={faChevronDown}
              size='xs'
              style={{
                color: 'var(--mantine-color-dimmed)',
                transform: showAdvanced ? 'rotate(0deg)' : 'rotate(-90deg)',
                transition: 'transform 0.15s ease',
              }}
            />
          </Flex>
        </UnstyledButton>

        <Collapse expanded={showAdvanced}>
          <Stack gap='xs'>
            <CollapsibleSection
              icon={faFolder}
              title={t('pages.server.files.modal.searchFiles.pathPatterns', {})}
              enabled={!!form.values.pathFilter}
              onToggle={(enabled) =>
                form.setFieldValue('pathFilter', enabled ? { include: [], exclude: [], caseInsensitive: true } : null)
              }
            >
              <Stack gap='sm'>
                <Group grow align='start'>
                  <TagsInput
                    label={t('pages.server.files.modal.searchFiles.include', {})}
                    placeholder={t('pages.server.files.modal.searchFiles.includePlaceholder', {})}
                    value={form.values.pathFilter?.include ?? []}
                    onChange={(value) =>
                      form.setFieldValue('pathFilter', {
                        include: value,
                        exclude: form.values.pathFilter?.exclude ?? [],
                        caseInsensitive: form.values.pathFilter?.caseInsensitive ?? true,
                      })
                    }
                  />
                  <TagsInput
                    label={t('pages.server.files.modal.searchFiles.exclude', {})}
                    placeholder={t('pages.server.files.modal.searchFiles.excludePlaceholder', {})}
                    value={form.values.pathFilter?.exclude ?? []}
                    onChange={(value) =>
                      form.setFieldValue('pathFilter', {
                        include: form.values.pathFilter?.include ?? [],
                        exclude: value,
                        caseInsensitive: form.values.pathFilter?.caseInsensitive ?? true,
                      })
                    }
                  />
                </Group>
                <Switch
                  label={t('common.form.caseInsensitive', {})}
                  checked={form.values.pathFilter?.caseInsensitive ?? true}
                  onChange={(e) =>
                    form.setFieldValue('pathFilter', {
                      include: form.values.pathFilter?.include ?? [],
                      exclude: form.values.pathFilter?.exclude ?? [],
                      caseInsensitive: e.target.checked,
                    })
                  }
                />
              </Stack>
            </CollapsibleSection>

            {fastDirectory && canReadContent && (
              <CollapsibleSection
                icon={faFileAlt}
                title={t('pages.server.files.modal.searchFiles.fileContent', {})}
                enabled={!!form.values.contentFilter}
                onToggle={(enabled) =>
                  form.setFieldValue(
                    'contentFilter',
                    enabled
                      ? {
                          query: '',
                          maxSearchSize: settings.server.maxFileManagerContentSearchSize,
                          includeUnmatched: false,
                          caseInsensitive: true,
                        }
                      : null,
                  )
                }
              >
                <Stack gap='sm'>
                  <Group grow align='start'>
                    <TextInput
                      label={t('pages.server.files.modal.searchFiles.searchText', {})}
                      placeholder={t('pages.server.files.modal.searchFiles.contentPlaceholder', {})}
                      size='sm'
                      {...form.getInputProps('contentFilter.query')}
                    />
                    <SizeInput
                      label={t('pages.server.files.modal.searchFiles.maxFileSize', {})}
                      mode='b'
                      min={0}
                      value={form.values.contentFilter?.maxSearchSize ?? ''}
                      error={form.errors['contentFilter.maxSearchSize']}
                      onChange={form.getInputProps('contentFilter.maxSearchSize').onChange}
                    />
                  </Group>
                  <Group grow>
                    <Switch
                      label={t('pages.server.files.modal.searchFiles.includeOversized', {})}
                      description={t('pages.server.files.modal.searchFiles.includeOversizedDescription', {})}
                      {...form.getInputProps('contentFilter.includeUnmatched', { type: 'checkbox' })}
                    />
                    <Switch
                      label={t('common.form.caseInsensitive', {})}
                      {...form.getInputProps('contentFilter.caseInsensitive', { type: 'checkbox' })}
                    />
                  </Group>
                </Stack>
              </CollapsibleSection>
            )}

            <CollapsibleSection
              icon={faHardDrive}
              title={t('pages.server.files.modal.searchFiles.fileSize', {})}
              enabled={!!form.values.sizeFilter}
              onToggle={(enabled) =>
                form.setFieldValue('sizeFilter', enabled ? { min: 0, max: 100 * 1024 * 1024 } : null)
              }
            >
              <Group grow>
                <SizeInput
                  label={t('pages.server.files.modal.searchFiles.minimum', {})}
                  mode='b'
                  min={0}
                  value={form.values.sizeFilter?.min ?? ''}
                  error={form.errors['sizeFilter.min']}
                  onChange={form.getInputProps('sizeFilter.min').onChange}
                />
                <SizeInput
                  label={t('pages.server.files.modal.searchFiles.maximum', {})}
                  mode='b'
                  min={0}
                  value={form.values.sizeFilter?.max ?? ''}
                  error={form.errors['sizeFilter.max']}
                  onChange={form.getInputProps('sizeFilter.max').onChange}
                />
              </Group>
            </CollapsibleSection>
          </Stack>
        </Collapse>
      </Stack>

      <FormModalFooter
        submitLabel={t('pages.server.files.button.search', {})}
        loading={loading}
        onClose={handleClose}
        closeLabel={t('common.button.cancel', {})}
      />
    </FormModal>
  );
}
