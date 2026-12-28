import { type ReactNode, useState } from 'react';
import Button from '@/elements/buttons/Button.tsx';
import Icon from '@/elements/data-display/Icon.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import {
  type FieldAction,
  type FieldActionFactory,
  type FieldActionTarget,
  type FieldActionTargets,
  resolveFieldActions,
} from '@/lib/fieldActions.ts';
import { resolveString } from '@/lib/lazy.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';

function FieldActionButton({ action }: { action: FieldAction }) {
  const [opened, setOpened] = useState(false);
  const allowed = useAdminCan(action.permission ?? [], false);

  if (!allowed) {
    return null;
  }

  const description = resolveString(action.description);

  return (
    <>
      {action.renderModal?.({ opened, onClose: () => setOpened(false) })}
      <Tooltip label={description} disabled={!description}>
        <Button
          variant='subtle'
          size='compact-xs'
          leftSection={action.icon && <Icon icon={action.icon} />}
          styles={{ section: { marginInlineEnd: 4 } }}
          aria-label={description}
          onMouseDown={(e) => e.preventDefault()}
          onClick={action.onClick ?? (() => setOpened(true))}
        >
          {resolveString(action.label)}
        </Button>
      </Tooltip>
    </>
  );
}

interface FieldActionsProps<Target extends FieldActionTarget> {
  target: Target;
  actions: FieldActionFactory<FieldActionTargets[Target]>[];
  search?: string;
  onSelect: (item: FieldActionTargets[Target]) => void;
  children: ReactNode;
}

export default function FieldActions<Target extends FieldActionTarget>({
  target,
  actions,
  search = '',
  onSelect,
  children,
}: FieldActionsProps<Target>) {
  const resolved = resolveFieldActions(
    [...actions, ...window.extensionContext.extensionRegistry.elements.fieldActions.getActions(target)],
    { search, onSelect },
  );

  return (
    <div className='relative'>
      {children}
      <div className='absolute top-0 right-0 flex gap-1'>
        {resolved.map((action) => (
          <FieldActionButton key={action.id} action={action} />
        ))}
      </div>
    </div>
  );
}
