import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { ModalProps } from '@mantine/core';
import classNames from 'classnames';
import { resolve } from 'pathe';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import pullFile from '@/api/server/files/pullFile.ts';
import queryFilePull from '@/api/server/files/queryFilePull.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import { ModalFooter } from '@/elements/modals/Modal.tsx';
import { freeDiskBytes } from '@/lib/files/diskSpace.ts';
import { bytesToString } from '@/lib/format/size.ts';
import { serverFilesPullQueryResultSchema, serverFilesPullSchema } from '@/lib/schemas/server/files.ts';
import FilePathPreview from '@/pages/server/files/modals/FilePathPreview.tsx';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useFileManager } from '@/providers/contexts/fileManagerContext.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

export default function PullFileModal({ ...props }: ModalProps) {
  const { t, tReact } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const server = useServerStore((state) => state.server);
  const diskBytes = useServerStore((state) => state.stats?.diskBytes ?? null);
  const trashBytes = useServerStore((state) => state.stats?.trashBytes ?? 0);
  const browsingDirectory = useFileManager((state) => state.browsingDirectory);

  const [queryLoading, setQueryLoading] = useState(false);
  const queryId = useRef(0);
  const [queryResult, setQueryResult] = useState<null | z.infer<typeof serverFilesPullQueryResultSchema>>(null);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof serverFilesPullSchema>>({
    initialValues: {
      url: '',
      name: '',
    },
    schema: serverFilesPullSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      await pullFile(server.uuid, {
        root: browsingDirectory,
        url: values.url,
        name: values.name,
      });
      addToast(t('pages.server.files.toast.filePullingStarted', {}), 'success');
    },
  });

  useEffect(() => {
    queryId.current++;
    setQueryLoading(false);
    setQueryResult(null);
  }, [form.values.url]);

  const doQueryFilePull = () => {
    const query = ++queryId.current;
    const { url } = form.values;
    setQueryLoading(true);

    queryFilePull(server.uuid, url)
      .then((data) => {
        if (query !== queryId.current) return;
        addToast(t('pages.server.files.toast.fileInfoRetrieved', {}), 'success');
        setQueryResult(data);
        form.setFieldValue('name', data.fileName || url.split('/').pop() || '');
      })
      .catch((msg) => {
        if (query === queryId.current) addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => {
        if (query === queryId.current) setQueryLoading(false);
      });
  };

  const freeBytes = freeDiskBytes(server.limits.disk, diskBytes);
  const exceedsFreeSpace = freeBytes !== null && !!queryResult?.fileSize && queryResult.fileSize > freeBytes;

  return (
    <FormModal
      title={t('pages.server.files.modal.pullFile.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <div className='grid grid-cols-4 gap-2'>
        <TextInput
          withAsterisk
          className='col-span-3'
          label={t('pages.server.files.modal.pullFile.form.fileUrl', {})}
          {...form.getInputProps('url')}
        />
        <Button
          className={classNames('self-end', !!form.errors.url && 'mb-5')}
          onClick={doQueryFilePull}
          loading={queryLoading}
          disabled={!form.isValid('url')}
        >
          {t('pages.server.files.modal.pullFile.form.query', {})}
        </Button>
      </div>

      <TextInput
        withAsterisk
        label={t('common.form.fileName', {})}
        placeholder={queryResult?.fileName ?? t('common.form.fileName', {})}
        className='mt-2'
        {...form.getInputProps('name')}
      />

      <FilePathPreview
        label={(path) => tReact('pages.server.files.modal.pullFile.createdAs', { path })}
        path={resolve(browsingDirectory, form.values.name ?? '')}
      />

      {exceedsFreeSpace && (
        <Alert color='yellow' className='mt-2' icon={faTriangleExclamation}>
          {t('pages.server.files.modal.pullFile.insufficientDisk', {
            size: bytesToString(queryResult?.fileSize ?? 0),
            free: bytesToString(Math.max(0, freeBytes ?? 0)),
          })}
          {trashBytes > 0 && (
            <Button
              size='xs'
              variant='light'
              color='yellow'
              className='mt-2 block'
              onClick={() => navigate(`/server/${server.uuidShort}/files/trash`)}
            >
              {t('elements.fileUpload.openTrash', {})}
            </Button>
          )}
        </Alert>
      )}

      <ModalFooter>
        <Button type='submit' loading={loading} disabled={!form.isValid()}>
          {t('pages.server.files.modal.pullFile.pull', {})}
          {queryResult?.fileSize ? ` (${bytesToString(queryResult.fileSize)})` : ''}
        </Button>
        <Button variant='default' onClick={handleClose}>
          {t('common.button.close', {})}
        </Button>
      </ModalFooter>
    </FormModal>
  );
}
