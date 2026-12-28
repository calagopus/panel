import { faCheck, faEgg, faPen, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ModalProps, useModalsStack } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import installEggs from '@/api/admin/egg-repositories/eggs/installEggs.ts';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import ItemPreviewList, { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import FieldActions from '@/elements/input/FieldActions.tsx';
import NestSelect from '@/elements/input/NestSelect.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import {
  adminEggRepositoryEggInstallSchema,
  adminEggRepositoryEggSchema,
  adminEggRepositorySchema,
} from '@/lib/schemas/admin/eggRepositories.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import NestCreateModal from '@/pages/admin/nests/modals/NestCreateModal.tsx';
import { nestCreateAction } from '@/pages/admin/nests/nestCreateAction.tsx';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type InstallFormValues = z.infer<typeof adminEggRepositoryEggInstallSchema>;

export default function EggRepositoryEggInstallModal({
  eggRepository,
  eggs,
  onInstalled,
  ...props
}: ModalProps & {
  eggRepository: z.infer<typeof adminEggRepositorySchema> | null;
  eggs: z.infer<typeof adminEggRepositoryEggSchema>[];
  onInstalled?: () => void;
}) {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const stack = useModalsStack(['install', 'nest']);

  const [createdNests, setCreatedNests] = useState<z.infer<typeof adminNestSchema>[]>([]);
  const [editing, setEditing] = useState<{ uuid: string; previous: string } | null>(null);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<InstallFormValues>({
    initialValues: { nestUuid: '', names: {} },
    schema: adminEggRepositoryEggInstallSchema,
    opened: props.opened,
    hydrate: () => ({
      nestUuid: eggRepository?.defaultNest?.uuid ?? '',
      names: Object.fromEntries(eggs.map((egg) => [egg.uuid, egg.exportedEgg.name])),
    }),
    onClose: props.onClose,
    onSubmit: async ({ nestUuid, names }) => {
      if (!eggRepository || eggs.length === 0) {
        return;
      }

      const installed = await installEggs(
        eggRepository.uuid,
        eggs.map((egg) => egg.uuid),
        nestUuid,
        Object.fromEntries(
          eggs.flatMap((egg) => (names[egg.uuid] !== egg.exportedEgg.name ? [[egg.uuid, names[egg.uuid]]] : [])),
        ),
      );

      queryClient.invalidateQueries({ queryKey: queryKeys.admin.nests.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.eggs.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.eggRepositories.eggsUnscoped() });
      addToast(
        t('pages.admin.eggRepositories.tabs.eggs.page.toast.installed', { eggs: tItem('egg', installed) }),
        'success',
      );
      onInstalled?.();
    },
  });

  useEffect(() => {
    setEditing(null);

    if (props.opened) {
      stack.open('install');
    } else {
      stack.closeAll();
    }
  }, [props.opened]);

  const selectAddedNest = (nest: z.infer<typeof adminNestSchema>) => {
    setCreatedNests((prev) => [...prev, nest]);
    form.setFieldValue('nestUuid', nest.uuid);
  };

  return (
    <Modal.Stack>
      <FormModal
        isDirty={isDirty}
        loading={loading}
        {...props}
        {...stack.register('install')}
        onClose={handleClose}
        onSubmit={handleSubmit}
        title={t('pages.admin.eggRepositories.tabs.eggs.page.modal.install.title', { eggs: tItem('egg', eggs.length) })}
      >
        <Stack>
          {eggs.length === 1 ? (
            <TextInput
              withAsterisk
              label={t('common.form.name', {})}
              placeholder={eggs[0].exportedEgg.name}
              description={eggs[0].exportedEgg.author}
              {...form.getInputProps(`names.${eggs[0].uuid}`)}
            />
          ) : (
            <ItemPreviewList
              items={eggs}
              getKey={(egg) => egg.uuid}
              renderItem={(egg) => {
                const path = `names.${egg.uuid}`;
                const name = form.values.names[egg.uuid] ?? egg.exportedEgg.name;
                const error = form.errors[path];
                const renamed = name !== egg.exportedEgg.name;

                return (
                  <ItemPreviewRow
                    icon={<FontAwesomeIcon icon={faEgg} />}
                    name={name || egg.exportedEgg.name}
                    description={
                      error ? (
                        <span className='text-(--mantine-color-error)'>{error}</span>
                      ) : renamed ? (
                        egg.exportedEgg.name
                      ) : (
                        egg.exportedEgg.author
                      )
                    }
                    editor={
                      editing?.uuid === egg.uuid ? (
                        <TextInput
                          size='xs'
                          autoFocus
                          data-mantine-stop-propagation
                          placeholder={egg.exportedEgg.name}
                          {...form.getInputProps(path)}
                          onBlur={() => setEditing(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setEditing(null);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              form.setFieldValue(path, editing.previous);
                              setEditing(null);
                            }
                          }}
                        />
                      ) : undefined
                    }
                    meta={
                      editing?.uuid === egg.uuid ? (
                        <ActionIcon
                          size='sm'
                          variant='subtle'
                          color='green'
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setEditing(null)}
                        >
                          <FontAwesomeIcon icon={faCheck} className='w-3.5 h-3.5' />
                        </ActionIcon>
                      ) : (
                        <Group gap={4} wrap='nowrap'>
                          {renamed && (
                            <Tooltip label={t('common.tooltip.resetToDefault', {})}>
                              <ActionIcon
                                size='sm'
                                variant='subtle'
                                color='gray'
                                onClick={() => form.setFieldValue(path, egg.exportedEgg.name)}
                              >
                                <FontAwesomeIcon icon={faRotateLeft} className='w-3.5 h-3.5' />
                              </ActionIcon>
                            </Tooltip>
                          )}
                          <Tooltip label={t('common.tooltip.edit', {})}>
                            <ActionIcon
                              size='sm'
                              variant='subtle'
                              color='gray'
                              onClick={() => setEditing({ uuid: egg.uuid, previous: name })}
                            >
                              <FontAwesomeIcon icon={faPen} className='w-3.5 h-3.5' />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      )
                    }
                  />
                );
              }}
            />
          )}

          <FieldActions
            target='admin.eggRepositories.installNest'
            actions={[nestCreateAction(t, () => stack.open('nest'))]}
            onSelect={selectAddedNest}
          >
            <NestSelect
              withAsterisk
              label={t('common.form.nest', {})}
              value={form.values.nestUuid || null}
              onChange={(uuid) => form.setFieldValue('nestUuid', uuid ?? '')}
              error={form.errors.nestUuid}
              includeItems={[...(eggRepository?.defaultNest ? [eggRepository.defaultNest] : []), ...createdNests]}
            />
          </FieldActions>

          <FormModalFooter
            submitLabel={t('pages.admin.eggRepositories.tabs.eggs.page.modal.install.button', {
              eggs: tItem('egg', eggs.length),
            })}
            loading={loading}
            disabled={!form.isValid()}
            onClose={handleClose}
          />
        </Stack>
      </FormModal>

      <NestCreateModal
        {...stack.register('nest')}
        onCreated={(nest) => {
          selectAddedNest(nest);
          stack.close('nest');
        }}
      />
    </Modal.Stack>
  );
}
