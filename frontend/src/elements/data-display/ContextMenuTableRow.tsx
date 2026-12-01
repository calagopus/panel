import { MenuProps, TableTrProps } from '@mantine/core';
import { ReactNode, Ref } from 'react';
import { ContextMenuRegistry } from 'shared/src/registries/slices/contextMenu';
import { TableRow, TableSelectionCell } from '@/elements/data-display/Table.tsx';
import ContextMenu, { ContextMenuItem, ContextMenuToggle } from '@/elements/overlays/ContextMenu.tsx';

export interface SelectableRowProps {
  ref?: Ref<HTMLTableRowElement>;
  isSelected?: boolean;
  onSelectionChange?: (selected: boolean, range?: boolean) => void;
}

type ContextMenuTableRowProps<P> = SelectableRowProps &
  Omit<TableTrProps, 'ref' | 'children'> & {
    items: ContextMenuItem[];
    selectionId?: string;
    enabled?: boolean;
    loading?: boolean;
    menuProps?: MenuProps;
    children: ReactNode;
  } & ({ registry: ContextMenuRegistry<P>; registryProps: P } | { registry?: never; registryProps?: never });

export default function ContextMenuTableRow<P>({
  ref,
  isSelected = false,
  onSelectionChange,
  selectionId,
  items,
  enabled,
  loading,
  menuProps,
  registry,
  registryProps,
  children,
  onContextMenu,
  ...rowProps
}: ContextMenuTableRowProps<P>) {
  const registryOptions = (registry ? { registry, registryProps } : {}) as
    | { registry: ContextMenuRegistry<P>; registryProps: P }
    | { registry?: never; registryProps?: never };

  return (
    <ContextMenu<P> items={items} enabled={enabled} loading={loading} menuProps={menuProps} {...registryOptions}>
      {({ items, openMenu }) => (
        <TableRow
          ref={ref}
          bg={isSelected ? 'var(--mantine-color-blue-light)' : undefined}
          {...rowProps}
          onContextMenu={(e) => {
            e.preventDefault();
            onContextMenu?.(e);
            openMenu(e.clientX, e.clientY);
          }}
        >
          {onSelectionChange !== undefined && (
            <TableSelectionCell id={selectionId ?? ''} checked={isSelected} onChange={onSelectionChange} />
          )}

          {children}

          <ContextMenuToggle items={items} openMenu={openMenu} />
        </TableRow>
      )}
    </ContextMenu>
  );
}
