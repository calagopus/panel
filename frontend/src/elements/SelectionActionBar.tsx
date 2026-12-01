import { ReactNode } from 'react';
import { ComponentListRegistry } from 'shared/src/registries/slices/componentList';
import ActionBar from '@/elements/ActionBar.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';

interface SelectionActionBarProps {
  opened: boolean;
  registry: ComponentListRegistry;
  slotName: string;
  children: ReactNode;
}

export default function SelectionActionBar({ opened, registry, slotName, children }: SelectionActionBarProps) {
  return (
    <ActionBar opened={opened}>
      <ExtensionSlot components={registry.prependedComponents} name={`${slotName}-prepended`} />

      {children}

      <ExtensionSlot components={registry.appendedComponents} name={`${slotName}-appended`} />
    </ActionBar>
  );
}
