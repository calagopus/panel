import { faDownload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ModalProps } from '@mantine/core';
import Button from '@/elements/buttons/Button.tsx';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { downloadTextFile } from '@/lib/download/download.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type RecoveryCodesModalProps = Omit<ModalProps, 'title' | 'children'> & {
  codes: string[];
};

export default function RecoveryCodesModal({ codes, ...props }: RecoveryCodesModalProps) {
  const { t } = useTranslations();

  return (
    <Modal title={t('pages.account.account.containers.twoFactor.modal.recoveryCodes.title', {})} {...props}>
      <Stack>
        <Text>{t('pages.account.account.containers.twoFactor.modal.recoveryCodes.description', {})}</Text>

        <CopyOnClick content={codes.join('\n')}>
          <Code block className='grid grid-cols-2 w-full gap-x-2'>
            {codes.map((code, i) => (
              <span key={code} className={i % 2 === 0 ? 'text-right' : 'text-left'}>
                {code}
              </span>
            ))}
          </Code>
        </CopyOnClick>

        <ModalFooter>
          <Button
            leftSection={<FontAwesomeIcon icon={faDownload} />}
            onClick={() => downloadTextFile(codes.join('\n'), 'recovery-codes.txt')}
          >
            {t('common.button.download', {})}
          </Button>
          <Button variant='default' onClick={props.onClose}>
            {t('common.button.close', {})}
          </Button>
        </ModalFooter>
      </Stack>
    </Modal>
  );
}
