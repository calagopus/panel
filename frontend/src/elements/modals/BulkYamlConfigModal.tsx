import { ModalProps } from '@mantine/core';
import { load } from 'js-yaml';
import { useEffect, useState } from 'react';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import YamlEditor from '@/elements/editors/YamlEditor.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export interface BulkYamlConfigLabels {
  title: string;
  applyButton: string;
  applied: (count: number) => string;
  appliedPartial?: (applied: number, failed: number) => string;
}

export default function BulkYamlConfigModal({
  applyFn,
  onApplied,
  selectedCount,
  labels,
  ...props
}: Omit<ModalProps, 'children'> & {
  applyFn: (config: object) => Promise<{ applied: number; ignoredPaths: string[] }>;
  onApplied: () => void;
  selectedCount?: number;
  labels: BulkYamlConfigLabels;
}) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const [yaml, setYaml] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!props.opened) setYaml('');
  }, [props.opened]);

  const doApply = () => {
    let parsed: object;
    try {
      parsed = load(yaml) as object;
    } catch (err) {
      addToast(t('common.toast.invalidYaml', { error: (err as Error).message }), 'error');
      return;
    }

    setLoading(true);
    applyFn(parsed)
      .then(({ applied, ignoredPaths }) => {
        const failed = Math.max((selectedCount ?? applied) - applied, 0);
        if (failed > 0) {
          addToast(
            labels.appliedPartial?.(applied, failed) ?? labels.applied(applied),
            applied === 0 ? 'error' : 'warning',
          );
        } else {
          addToast(labels.applied(applied), 'success');
        }
        if (ignoredPaths.length > 0) {
          addToast(t('elements.lockedConfigPaths.toast.ignored', { paths: ignoredPaths.join(', ') }), 'warning');
        }
        if (failed > 0 && applied === 0) return;

        onApplied();
        props.onClose();
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setLoading(false));
  };

  return (
    <Modal title={labels.title} size='xl' {...props}>
      <Stack>
        <div className='rounded-md overflow-hidden'>
          <YamlEditor
            height='50vh'
            value={yaml}
            onChange={(value) => setYaml(value ?? '')}
            onSave={doApply}
            onMount={(editor) => editor.focus()}
          />
        </div>

        <ModalFooter>
          <Button onClick={doApply} loading={loading} disabled={!yaml.trim()}>
            {labels.applyButton}
          </Button>
          <Button variant='default' onClick={props.onClose}>
            {t('common.button.cancel', {})}
          </Button>
        </ModalFooter>
      </Stack>
    </Modal>
  );
}
