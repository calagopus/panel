import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ButtonVariant, DefaultMantineColor } from '@mantine/core';
import { ReactNode, useState } from 'react';
import Button from '@/elements/buttons/Button.tsx';
import ItemPreviewList from '@/elements/data-display/ItemPreviewList.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { ItemKey, useBulkAction } from '@/plugins/selection/useBulkAction.ts';

interface BulkActionConfirm<T> {
  title: string;
  content: ReactNode;
  confirmLabel?: string;
  preview?: {
    getKey: (item: T) => string;
    render: (item: T) => ReactNode;
  };
  alerts?: ReactNode;
}

interface BulkActionButtonProps<T> {
  action: string;
  label: string;
  icon: IconDefinition;
  color?: DefaultMantineColor;
  variant?: ButtonVariant;
  items: T[];
  itemKey: ItemKey;
  verb: string;
  request: (item: T) => Promise<unknown>;
  skipped?: number;
  disabled?: boolean;
  onFinished?: () => void;
  onSuccess?: (successful: number) => void;
  confirm?: BulkActionConfirm<T>;
}

export default function BulkActionButton<T>({
  action,
  label,
  icon,
  color,
  variant,
  items,
  itemKey,
  verb,
  request,
  skipped,
  disabled,
  onFinished,
  onSuccess,
  confirm,
}: BulkActionButtonProps<T>) {
  const { run, loading } = useBulkAction();
  const [confirming, setConfirming] = useState(false);

  const execute = async () => {
    setConfirming(false);

    const { successful } = await run({ action, items, itemKey, verb, request, skipped, onFinished });

    if (successful > 0) {
      onSuccess?.(successful);
    }
  };

  return (
    <>
      {confirm && (
        <ConfirmationModal
          opened={confirming}
          onClose={() => setConfirming(false)}
          title={confirm.title}
          confirm={confirm.confirmLabel ?? label}
          onConfirmed={execute}
        >
          <Stack>
            {confirm.content}

            {confirm.preview && (
              <ItemPreviewList items={items} getKey={confirm.preview.getKey} renderItem={confirm.preview.render} />
            )}

            {confirm.alerts}
          </Stack>
        </ConfirmationModal>
      )}

      <Button
        color={color}
        variant={variant}
        onClick={() => (confirm ? setConfirming(true) : execute())}
        loading={loading === action}
        disabled={disabled}
      >
        <FontAwesomeIcon icon={icon} className='mr-2' />
        {label} ({items.length})
      </Button>
    </>
  );
}
