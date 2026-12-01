import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import createCommandSnippet from '@/api/me/command-snippets/createCommandSnippet.ts';
import updateCommandSnippet from '@/api/me/command-snippets/updateCommandSnippet.ts';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userCommandSnippetSchema, userCommandSnippetUpdateSchema } from '@/lib/schemas/user/commandSnippets.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import CommandSnippetMatcherBuilder from '../CommandSnippetMatcherBuilder.tsx';

type CommandSnippetFormValues = z.infer<typeof userCommandSnippetUpdateSchema>;

const emptyFormValues: CommandSnippetFormValues = {
  name: '',
  matcher: { type: 'all' },
  command: 'say hello world',
};

const toFormValues = (commandSnippet: z.infer<typeof userCommandSnippetSchema>): CommandSnippetFormValues => ({
  name: commandSnippet.name,
  matcher: commandSnippet.matcher,
  command: commandSnippet.command,
});

type Props = ModalProps & {
  contextCommandSnippet?: z.infer<typeof userCommandSnippetSchema>;
};

export default function CommandSnippetCreateOrUpdateModal({ contextCommandSnippet, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<CommandSnippetFormValues>({
    initialValues: emptyFormValues,
    schema: userCommandSnippetUpdateSchema,
    opened: props.opened,
    hydrate: () => (contextCommandSnippet ? toFormValues(contextCommandSnippet) : undefined),
    onClose: props.onClose,
    onSubmit: async (values) => {
      await toastAction<unknown>(
        contextCommandSnippet ? updateCommandSnippet(contextCommandSnippet.uuid, values) : createCommandSnippet(values),
        {
          success: contextCommandSnippet
            ? t('pages.account.commandSnippets.modal.editCommandSnippet.toast.updated', {})
            : t('pages.account.commandSnippets.modal.createCommandSnippet.toast.created', {}),
          invalidate: [queryKeys.user.commandSnippets.all()],
        },
      );
    },
  });

  return (
    <FormModal
      title={
        contextCommandSnippet
          ? t('pages.account.commandSnippets.modal.editCommandSnippet.title', {})
          : t('pages.account.commandSnippets.modal.createCommandSnippet.title', {})
      }
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput withAsterisk label={t('common.form.name', {})} {...form.getInputProps('name')} />

        <Stack gap='xs'>
          <div>
            <Text fw={500}>{t('pages.account.commandSnippets.form.matcher', {})}</Text>
            <Text size='xs' c='dimmed'>
              {t('pages.account.commandSnippets.form.matcherDescription', {})}
            </Text>
          </div>
          <CommandSnippetMatcherBuilder
            matcher={form.values.matcher}
            onChange={(matcher) => form.setFieldValue('matcher', matcher)}
          />
        </Stack>

        <TextArea
          withAsterisk
          label={t('common.form.command', {})}
          rows={3}
          resize='none'
          {...form.getInputProps('command')}
        />

        <FormModalFooter
          submitLabel={contextCommandSnippet ? t('common.button.edit', {}) : t('common.button.create', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
