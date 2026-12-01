import { ReactElement, Ref } from 'react';
import type { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import type { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import Table, { TableHeaderProps, TableProps, tableSelectionHeader } from '@/elements/data-display/Table.tsx';
import SelectionArea from '@/elements/dnd/SelectionArea.tsx';
import { type LazyString } from '@/lib/lazy.ts';

interface SelectableTableProps<T extends object, K extends string> extends Omit<TableProps, 'columns' | 'children'> {
  selection: TableSelection<T, K>;
  selectable?: boolean;
  columns: (LazyString | TableHeaderProps)[];
  items: readonly T[] | undefined;
  getKey: (item: T) => string;
  renderRow: (
    item: T,
    rowProps: Required<Pick<SelectableRowProps, 'ref' | 'isSelected'>> & SelectableRowProps,
  ) => ReactElement;
}

export default function SelectableTable<T extends object, K extends string>({
  selection,
  selectable = true,
  columns,
  items,
  getKey,
  renderRow,
  ...tableProps
}: SelectableTableProps<T, K>) {
  const { selected, allSelected, selectAll, clear, toggle, selectionAreaProps } = selection;

  return (
    <SelectionArea {...selectionAreaProps} disabled={!selectable}>
      <Table
        columns={
          selectable
            ? [
                tableSelectionHeader({
                  checked: allSelected,
                  indeterminate: selected.size > 0 && !allSelected,
                  onChange: (checked) => (checked ? selectAll() : clear()),
                }),
                ...columns,
              ]
            : columns
        }
        {...tableProps}
      >
        {items?.map((item) => (
          <SelectionArea.Selectable key={getKey(item)} item={item}>
            {(ref: Ref<HTMLElement>) =>
              renderRow(item, {
                ref: ref as Ref<HTMLTableRowElement>,
                isSelected: selected.has(getKey(item)),
                onSelectionChange: selectable ? (checked, range) => toggle(item, checked, range) : undefined,
              })
            }
          </SelectionArea.Selectable>
        ))}
      </Table>
    </SelectionArea>
  );
}
