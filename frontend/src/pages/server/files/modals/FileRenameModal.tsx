import { ModalProps } from '@mantine/core';
import { basename, dirname, join } from 'pathe';
import { useEffect } from 'react';
import { z } from 'zod';
import { useShallow } from 'zustand/react/shallow';
import { httpErrorToHuman } from '@/api/axios.ts';
import renameFiles from '@/api/server/files/renameFiles.ts';
import TextInput from '@/elements/input/TextInput.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { createUndoAction } from '@/lib/files/undoableFileMutation.ts';
import { serverDirectoryEntrySchema, serverFilesNameSchema } from '@/lib/schemas/server/files.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useUndoableToast } from '@/plugins/toast/useUndoableToast.ts';
import { useFileManager, useFileManagerApi } from '@/providers/contexts/fileManagerContext.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import { fileManagerUndoScope } from '@/stores/undoHistory.ts';

type DirectoryEntry = z.infer<typeof serverDirectoryEntrySchema>;

type Props = ModalProps & {
  file: DirectoryEntry | null;
};

export default function FileRenameModal({ file, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);
  const addUndoableToast = useUndoableToast(fileManagerUndoScope(server.uuid));
  const store = useFileManagerApi();
  const { browsingDirectory, addSelectedFile, removeSelectedFile, invalidateFilemanager } = useFileManager(
    useShallow((state) => ({
      browsingDirectory: state.browsingDirectory,
      addSelectedFile: state.addSelectedFile,
      removeSelectedFile: state.removeSelectedFile,
      invalidateFilemanager: state.invalidateFilemanager,
    })),
  );

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof serverFilesNameSchema>>({
    initialValues: {
      name: '',
    },
    schema: serverFilesNameSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      if (!file) return;

      const relativeDirectory = dirname(file.name);
      const directory = join(browsingDirectory, relativeDirectory);
      const oldName = basename(file.name);
      const newName = values.name;
      const renamedFile = { ...file, name: join(relativeDirectory, newName) };

      const replaceSelected = (from: DirectoryEntry, to: DirectoryEntry) => {
        const state = store.getState();
        if (state.browsingDirectory !== browsingDirectory || !state.selectedFiles.has(from)) return;

        removeSelectedFile(from);
        addSelectedFile(to);
      };

      const { renamed } = await renameFiles({
        uuid: server.uuid,
        root: directory,
        files: [
          {
            from: oldName,
            to: newName,
          },
        ],
      });

      if (renamed < 1) {
        addToast(t('pages.server.files.toast.fileCouldNotBeRenamed', {}), 'error');
        return;
      }

      addUndoableToast(
        t('pages.server.files.toast.fileRenamed', {}),
        createUndoAction(
          async () => {
            const result = await renameFiles({
              uuid: server.uuid,
              root: directory,
              files: [{ from: newName, to: oldName }],
            });
            if (result.renamed > 0) replaceSelected(renamedFile, file);
            return result;
          },
          (result) => result.renamed,
          {
            addToast,
            invalidateFilemanager,
            cannotUndoMessage: t('pages.server.files.toast.renameCouldNotBeUndone', {}),
            undoneMessage: t('pages.server.files.toast.renameUndone', {}),
            onError: (msg) => addToast(httpErrorToHuman(msg), 'error'),
          },
        ),
      );
      invalidateFilemanager();
      replaceSelected(file, renamedFile);
    },
  });

  useEffect(() => {
    if (file && props.opened) {
      const values = { name: basename(file.name) };

      form.setValues(values);
      form.resetDirty(values);
    }
  }, [file, props.opened]);

  return (
    <FormModal
      title={t('pages.server.files.modal.renameFile.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <TextInput withAsterisk label={t('common.form.fileName', {})} data-autofocus {...form.getInputProps('name')} />

      <FormModalFooter
        submitLabel={t('pages.server.files.button.rename', {})}
        loading={loading}
        onClose={handleClose}
      />
    </FormModal>
  );
}
