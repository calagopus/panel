import { useComputedColorScheme } from '@mantine/core';
import { join } from 'pathe';
import { useEffect, useRef, useState } from 'react';
import { createSearchParams, useNavigate, useSearchParams } from 'react-router';
import { vscodeFrameUrl, type VscodeMessage } from 'vscode-editor/protocol';
import Button from '@/elements/buttons/Button.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { useBlocker } from '@/plugins/useBlocker.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useRelativePageStore } from '@/stores/relativePage.ts';
import { useServerStore } from '@/stores/server.ts';

export default function VscodeEditor() {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const server = useServerStore((state) => state.server);
  const setTitle = useRelativePageStore((state) => state.setTitle);
  const colorScheme = useComputedColorScheme('dark');
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [dirty, setDirty] = useState(false);
  const blocker = useBlocker(dirty);

  const directory = searchParams.get('directory') || '/';
  const file = searchParams.get('file');

  const [frameUrl] = useState(() =>
    vscodeFrameUrl({
      server: server.uuid,
      name: server.name,
      file: file ? join('/', directory, file) : undefined,
      colorScheme,
      backLabel: t('pages.server.files.vscode.back', {}),
    }),
  );

  const close = () => navigate(`/server/${server.uuidShort}/files?${createSearchParams({ directory })}`);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    setTitle(`${server.name} - VS Code`);
  }, [server.name, setTitle]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<VscodeMessage>) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;

      switch (event.data?.type) {
        case 'vscode:ready':
          setStatus('ready');
          frameRef.current?.focus();
          break;
        case 'vscode:failed':
          setStatus('failed');
          setError(event.data.message);
          break;
        case 'vscode:dirty':
          setDirty(event.data.dirty);
          break;
        case 'vscode:close':
          closeRef.current();
          break;
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const retry = () => {
    setStatus('loading');
    setDirty(false);
    setAttempt((current) => current + 1);
  };

  return (
    <div className='fixed-viewport z-[120] bg-(--mantine-color-body)'>
      <ConfirmationModal
        title={t('pages.server.files.modal.unsavedChanges.title', {})}
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset()}
        onConfirmed={() => blocker.proceed()}
        confirm={t('common.button.leavePage', {})}
        zIndex={300}
      >
        {t('pages.server.files.modal.unsavedChanges.content', {}).md()}
      </ConfirmationModal>

      {status !== 'failed' && (
        <iframe
          key={attempt}
          ref={frameRef}
          src={frameUrl}
          title='VS Code'
          allow='clipboard-read; clipboard-write'
          className='size-full border-0'
          style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }}
        />
      )}

      {status !== 'ready' && (
        <div className='absolute inset-0 flex flex-col items-center justify-center gap-4'>
          {status === 'loading' ? <Spinner size={48} /> : <ErrorState error={error} onRetry={retry} />}
          <Button variant='subtle' color='gray' onClick={close}>
            {t('pages.server.files.vscode.back', {})}
          </Button>
        </div>
      )}
    </div>
  );
}
