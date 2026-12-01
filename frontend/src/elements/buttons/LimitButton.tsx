import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { AccountLimit } from '@/plugins/useAccountLimit.ts';
import Button, { ButtonProps } from '@/elements/buttons/Button.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';

interface LimitButtonProps extends ButtonProps {
  limit: AccountLimit;
  icon?: IconDefinition | null;
}

export default function LimitButton({ limit, icon = faPlus, disabled, children, ...props }: LimitButtonProps) {
  return (
    <ConditionalTooltip enabled={limit.atLimit} label={limit.tooltip}>
      <Button
        color='blue'
        leftSection={icon ? <FontAwesomeIcon icon={icon} /> : undefined}
        disabled={disabled || limit.atLimit}
        {...props}
      >
        {children}
      </Button>
    </ConditionalTooltip>
  );
}
