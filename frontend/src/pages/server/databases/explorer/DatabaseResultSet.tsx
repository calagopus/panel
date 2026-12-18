import { faChevronDown, faChevronUp, faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import { MouseEvent as ReactMouseEvent, ReactNode, Ref, useState } from 'react';
import { z } from 'zod';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Table, { TableData, TableHeaderProps, TableRow, tableSelectionHeader } from '@/elements/data-display/Table.tsx';
import SelectionArea from '@/elements/dnd/SelectionArea.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import {
  serverDatabaseQueryResultSchema,
  serverDatabaseQueryValueSchema,
  serverDatabaseSchemaColumnSchema,
} from '@/lib/schemas/server/databases.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DatabaseResultCell from './DatabaseResultCell.tsx';

export interface DatabaseResultSort {
  orderBy: string | null;
  descending: boolean;
  onSort: (column: string) => void;
}

export interface DatabaseResultEditing {
  editableColumns: Map<string, z.infer<typeof serverDatabaseSchemaColumnSchema>>;
  rowIds: (string | null)[];
  isDirty: (rowId: string, column: string) => boolean;
  onChange: (rowId: string, column: string, value: z.infer<typeof serverDatabaseQueryValueSchema>) => void;
  selected: Set<string>;
  onSelectRow: (rowId: string, selected: boolean) => void;
  onToggleAll: () => void;
  onSelectedStart: (event: ReactMouseEvent | MouseEvent) => void;
  onSelected: (rowIds: string[]) => void;
  ghosts: Record<string, z.infer<typeof serverDatabaseQueryValueSchema>>[];
  ghostPlaceholder: string;
  onGhostChange: (index: number, column: string, value: z.infer<typeof serverDatabaseQueryValueSchema>) => void;
  onGhostRemove: (index: number) => void;
}

type CellPosition = { column: string } & (
  | { ghostIndex: number; rowId?: never }
  | { rowId: string; ghostIndex?: never }
);

function SortIndicator({ active, descending }: { active: boolean; descending: boolean }) {
  return (
    <div className='inline-flex flex-col items-center self-center -mt-0.5'>
      <FontAwesomeIcon
        icon={faChevronUp}
        size='xs'
        className={classNames(
          '-mb-0.5',
          active && !descending ? 'text-(--mantine-color-text)' : 'text-(--mantine-color-dimmed)',
        )}
      />
      <FontAwesomeIcon
        icon={faChevronDown}
        size='xs'
        className={active && descending ? 'text-(--mantine-color-text)' : 'text-(--mantine-color-dimmed)'}
      />
    </div>
  );
}

export default function DatabaseResultSet({
  result,
  sort,
  editing,
  loading,
  error,
}: {
  result: z.infer<typeof serverDatabaseQueryResultSchema>;
  sort?: DatabaseResultSort;
  editing?: DatabaseResultEditing;
  loading?: boolean;
  error?: string | null;
}) {
  const { t, tItem } = useTranslations();
  const [active, setActive] = useState<CellPosition | null>(null);

  const truncatedAlert = result.truncated && (
    <Alert color='yellow' icon={faTriangleExclamation}>
      {t('pages.server.databases.explorer.result.truncated', {})}
    </Alert>
  );

  if (result.columns.length === 0) {
    return (
      <Stack gap='xs'>
        {truncatedAlert}

        <Text size='sm' c='dimmed'>
          {t('pages.server.databases.explorer.result.rowsAffected', { rows: tItem('row', result.rowsAffected) })}
        </Text>
      </Stack>
    );
  }

  const isActive = (position: CellPosition) =>
    active !== null &&
    active.ghostIndex === position.ghostIndex &&
    active.rowId === position.rowId &&
    active.column === position.column;

  const navigate = (from: CellPosition, delta: 1 | -1) => {
    if (!editing) return;

    const editableOrder = result.columns
      .map((column) => column.name)
      .filter((name) => editing.editableColumns.has(name));
    const editableRowIds = editing.rowIds.filter((rowId) => rowId !== null);
    const rowCount = editing.ghosts.length + editableRowIds.length;
    const rowIndex = from.rowId === undefined ? -1 : editableRowIds.indexOf(from.rowId);
    const rowPosition = from.rowId === undefined ? from.ghostIndex : editing.ghosts.length + rowIndex;
    const flat = rowPosition * editableOrder.length + editableOrder.indexOf(from.column) + delta;

    if ((from.rowId !== undefined && rowIndex === -1) || flat < 0 || flat >= rowCount * editableOrder.length) {
      setActive(null);
      return;
    }

    const nextRow = Math.floor(flat / editableOrder.length);
    const column = editableOrder[flat % editableOrder.length];

    setActive(
      nextRow < editing.ghosts.length
        ? { ghostIndex: nextRow, column }
        : { rowId: editableRowIds[nextRow - editing.ghosts.length], column },
    );
  };

  const cellProps = (position: CellPosition) => ({
    editing: isActive(position),
    onEditingChange: (open: boolean) => setActive(open ? position : isActive(position) ? null : active),
    onNavigate: (delta: 1 | -1) => navigate(position, delta),
  });

  const columns: TableHeaderProps[] = result.columns.map((column) => ({
    name: column.name,
    rightSection: (
      <Group gap={6} wrap='nowrap'>
        <Text size='xs' c='dimmed'>
          {column.typeName}
        </Text>
        {sort && <SortIndicator active={sort.orderBy === column.name} descending={sort.descending} />}
      </Group>
    ),
    onClick: sort ? () => sort.onSort(column.name) : undefined,
  }));

  const selectableRows = editing ? editing.rowIds.filter((rowId) => rowId !== null).length : 0;

  if (editing) {
    columns.unshift(
      tableSelectionHeader({
        checked: editing.selected.size > 0 && editing.selected.size === selectableRows,
        indeterminate: editing.selected.size > 0 && editing.selected.size < selectableRows,
        onChange: editing.onToggleAll,
      }),
    );
  }

  const table = (
    <Stack gap='xs'>
      {truncatedAlert}

      <Table
        columns={columns}
        loading={loading}
        error={error}
        verticalSpacing={4}
        pagination={{
          total: result.rows.length + (editing?.ghosts.length ?? 0),
          perPage: result.rows.length + (editing?.ghosts.length ?? 0),
          page: 1,
          data: result.rows,
        }}
      >
        {editing?.ghosts.map((ghost, ghostIndex) => (
          <TableRow key={`ghost-${ghostIndex}`} bg='var(--mantine-color-green-light)'>
            <TableData>
              <ActionIcon variant='subtle' color='gray' size='sm' onClick={() => editing.onGhostRemove(ghostIndex)}>
                <FontAwesomeIcon icon={faXmark} />
              </ActionIcon>
            </TableData>
            {result.columns.map((column) => (
              <DatabaseResultCell
                key={`ghost-${ghostIndex}-${column.name}`}
                value={ghost[column.name]}
                column={editing.editableColumns.get(column.name)}
                placeholder={editing.ghostPlaceholder}
                editable={editing.editableColumns.has(column.name)}
                onChange={(next) => editing.onGhostChange(ghostIndex, column.name, next)}
                {...cellProps({ ghostIndex, column: column.name })}
              />
            ))}
          </TableRow>
        ))}

        {result.rows.map((row, rowIndex) => {
          const rowId = editing?.rowIds[rowIndex] ?? null;

          return (
            <Row
              key={rowId === null ? `row-${rowIndex}` : `id-${rowId}`}
              rowId={rowId}
              selected={rowId !== null && editing?.selected.has(rowId)}
            >
              {editing && (
                <TableData>
                  <Checkbox
                    checked={rowId !== null && editing.selected.has(rowId)}
                    disabled={rowId === null}
                    onChange={(event) => rowId !== null && editing.onSelectRow(rowId, event.currentTarget.checked)}
                  />
                </TableData>
              )}
              {row.map((value, valueIndex) => {
                const column = result.columns[valueIndex].name;

                if (!editing || rowId === null) {
                  return <DatabaseResultCell key={`value-${valueIndex}`} value={value} />;
                }

                return (
                  <DatabaseResultCell
                    key={`value-${valueIndex}`}
                    value={value}
                    column={editing.editableColumns.get(column)}
                    editable={editing.editableColumns.has(column)}
                    dirty={editing.isDirty(rowId, column)}
                    onChange={(next) => editing.onChange(rowId, column, next)}
                    {...cellProps({ rowId, column })}
                  />
                );
              })}
            </Row>
          );
        })}
      </Table>
    </Stack>
  );

  if (!editing) {
    return table;
  }

  return (
    <SelectionArea onSelectedStart={editing.onSelectedStart} onSelected={editing.onSelected}>
      {table}
    </SelectionArea>
  );
}

function Row({ rowId, selected, children }: { rowId: string | null; selected?: boolean; children: ReactNode }) {
  const bg = selected ? 'var(--mantine-color-blue-light)' : undefined;

  if (rowId === null) {
    return <TableRow>{children}</TableRow>;
  }

  return (
    <SelectionArea.Selectable item={rowId}>
      {(ref) => (
        <TableRow ref={ref as Ref<HTMLTableRowElement>} bg={bg}>
          {children}
        </TableRow>
      )}
    </SelectionArea.Selectable>
  );
}
