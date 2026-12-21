import { ModalProps } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { join } from 'pathe';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import getFileFingerprint from '@/api/server/files/getFileFingerprint.ts';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Select from '@/elements/input/Select.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import { fingerprintAlgorithmLabelMapping } from '@/lib/enums.ts';
import { serverDirectoryEntrySchema, serverFilesFingerprintSchema } from '@/lib/schemas/server/files.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useFileManager } from '@/providers/contexts/fileManagerContext.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

type Props = ModalProps & {
  file: z.infer<typeof serverDirectoryEntrySchema> | null;
};

export default function FileFingerprintsModal({ file, ...props }: Props) {
  const { t } = useTranslations();
  const browsingDirectory = useFileManager((state) => state.browsingDirectory);
  const server = useServerStore((state) => state.server);
  const { addToast } = useToast();

  const [fingerprint, setFingerprint] = useState('');
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  const form = useForm<z.infer<typeof serverFilesFingerprintSchema>>({
    initialValues: {
      algorithm: 'sha256',
    },
    ...liveValidation,
    validate: zod4Resolver(serverFilesFingerprintSchema),
  });

  useEffect(() => {
    requestId.current++;
    setFingerprint('');
    setLoading(false);
  }, [props.opened, server.uuid, browsingDirectory, file?.name, form.values.algorithm]);

  const doGetFingerprint = () => {
    if (!file) return;

    const request = ++requestId.current;

    setLoading(true);

    getFileFingerprint(server.uuid, join(browsingDirectory, file.name), form.values.algorithm)
      .then((fingerprint) => {
        if (request === requestId.current) setFingerprint(fingerprint);
      })
      .catch((msg) => {
        if (request === requestId.current) addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => {
        if (request === requestId.current) setLoading(false);
      });
  };

  return (
    <Modal title={t('pages.server.files.modal.fileFingerprints.title', {})} size='sm' {...props}>
      <form onSubmit={form.onSubmit(() => doGetFingerprint())}>
        <div className='grid grid-cols-3 gap-2'>
          <Select
            withAsterisk
            label={t('pages.server.files.modal.fileFingerprints.form.algorithm', {})}
            data={Object.entries(fingerprintAlgorithmLabelMapping).map(([value, label]) => ({
              label,
              value,
            }))}
            {...form.getInputProps('algorithm')}
          />

          <CopyOnClick content={fingerprint} className='text-left col-span-2'>
            <TextInput
              label={t('pages.server.files.modal.fileFingerprints.form.fingerprint', {})}
              value={fingerprint || t('common.na', {})}
              className='pointer-events-none'
              readOnly
            />
          </CopyOnClick>
        </div>

        <FormModalFooter
          submitLabel={t('pages.server.files.modal.fileFingerprints.button.calculate', {})}
          loading={loading}
          onClose={props.onClose}
        />
      </form>
    </Modal>
  );
}
