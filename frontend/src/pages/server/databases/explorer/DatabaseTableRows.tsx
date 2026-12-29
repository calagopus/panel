import { faChevronLeft, faChevronRight, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import {
  serverDatabaseBrowseFilterSchema,
  serverDatabaseQueryResultSchema,
  serverDatabaseQueryValueSchema,
  serverDatabaseSchemaTableSchema,
} from '@/lib/schemas/server/databases.ts';
import { useKeyboardShortcuts } from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useSelectionArea } from '@/plugins/selection/useSelectionArea.ts';
import { useDatabaseExplorer } from '@/providers/contexts/databaseExplorerContext.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DatabaseResultSet from './DatabaseResultSet.tsx';
import { tableIdentity } from './DatabaseSchemaPanel.tsx';
import DatabaseTableFilters, { parseFilters, serializeFilters } from './DatabaseTableFilters.tsx';

const ROWS_PER_PAGE = 50;

export function clearRowParams(params: URLSearchParams) {
  params.delete('sort');
  params.delete('desc');
  params.delete('offset');
  params.delete('filters');
}

export default function DatabaseTableRows({ table }: { table: z.infer<typeof serverDatabaseSchemaTableSchema> }) {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const { api, keys, can, user } = useDatabaseExplorer();
  const [searchParams, setSearchParams] = useSearchParams();
  const canEdit = can('edit-rows');

  const [edits, setEdits] = useState<Record<string, Record<string, z.infer<typeof serverDatabaseQueryValueSchema>>>>(
    {},
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [ghosts, setGhosts] = useState<Record<string, z.infer<typeof serverDatabaseQueryValueSchema>>[]>([]);
  const [saving, setSaving] = useState(false);
  const [openModal, setOpenModal] = useState<'deleteRows' | null>(null);
  const [previous, setPrevious] = useState<number[]>([]);

  const orderBy = searchParams.get('sort');
  const descending = searchParams.get('desc') === '1';
  const offset = Math.max(0, Number(searchParams.get('offset')) || 0);
  const filtersParam = searchParams.get('filters');
  const filters = parseFilters(filtersParam);

  const setParams = (apply: (next: URLSearchParams) => void) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        apply(next);

        return next;
      },
      { replace: true },
    );
  };

  const setOffset = (next: number) =>
    setParams((params) => (next > 0 ? params.set('offset', next.toString()) : params.delete('offset')));

  const setFilters = (next: z.infer<typeof serverDatabaseBrowseFilterSchema>[]) =>
    setParams((params) => {
      if (next.length > 0) {
        params.set('filters', serializeFilters(next));
      } else {
        params.delete('filters');
      }

      params.delete('offset');
    });

  const options = {
    schema: table.schema,
    table: table.name,
    orderBy,
    descending,
    offset,
    filters,
  };

  const {
    data: result,
    loading,
    error,
    invalidate,
  } = useResource({
    queryKey: [...keys.rows, user?.selected.uuid, options],
    queryFn: () => api.browseRows({ ...options, limit: ROWS_PER_PAGE }),
    keepPrevious: true,
  });

  const primaryKey = table.columns.filter((column) => column.primaryKey);
  const rowsEditable = canEdit && !table.view && primaryKey.length > 0;
  const editableColumns = new Map(
    rowsEditable
      ? table.columns.filter((column) => !column.generated).map((column) => [column.name, column] as const)
      : [],
  );

  const fallback: z.infer<typeof serverDatabaseQueryResultSchema> = {
    columns: table.columns.map((column) => ({
      name: column.name,
      typeName: column.typeName,
      binary: column.binary,
    })),
    rows: [],
    rowsAffected: 0,
    truncated: false,
  };

  const base = result?.columns.length ? result : fallback;

  const keysFor = (row: z.infer<typeof serverDatabaseQueryValueSchema>[]) => {
    const rowKeys: { column: string; value: string }[] = [];

    for (const column of primaryKey) {
      const value = row[base.columns.findIndex((entry) => entry.name === column.name)];
      if (!value || value.type === 'null' || value.truncated) return null;

      rowKeys.push({ column: column.name, value: value.value });
    }

    return rowKeys;
  };

  const rowKeys = base.rows.map(keysFor);
  const rowIds = rowKeys.map((entry) => entry && JSON.stringify(entry.map((key) => key.value)));

  const pendingEdits = rowIds.flatMap((rowId, rowIndex) => {
    const keys = rowKeys[rowIndex];
    const rowEdits = rowId === null ? undefined : edits[rowId];
    if (!keys || !rowEdits) return [];

    const values = Object.entries(rowEdits).filter(([name]) => editableColumns.has(name));

    return values.length > 0 ? [{ keys, values }] : [];
  });
  const dirtyCount = pendingEdits.reduce((total, row) => total + row.values.length, 0) + ghosts.length;
  const selectableIds = rowIds.filter((rowId) => rowId !== null);
  const selectedIds = new Set(selectableIds.filter((rowId) => selected.has(rowId)));

  const loaded = dirtyCount
    ? {
        ...base,
        rows: base.rows.map((row, rowIndex) => {
          const rowId = rowIds[rowIndex];
          const rowEdits = rowId === null ? undefined : edits[rowId];

          return rowEdits ? row.map((value, valueIndex) => rowEdits[base.columns[valueIndex].name] ?? value) : row;
        }),
      }
    : base;

  const { onSelectedStart, onSelected } = useSelectionArea<string>({
    identify: (rowId) => rowId,
    getSelected: () => [...selectedIds],
    setSelected: (ids) => setSelected(new Set(ids)),
  });

  const reset = () => {
    setEdits({});
    setGhosts([]);
    setSelected(new Set());
  };

  const query = JSON.stringify([orderBy, descending, filtersParam]);
  const [view, setView] = useState({ query, offset });
  if (view.query !== query || view.offset !== offset) {
    setView({ query, offset });
    reset();
    if (view.query !== query) setPrevious([]);
  }

  const runMutation = async (action: () => Promise<number>) => {
    setSaving(true);

    try {
      const affected = await action();
      addToast(t('pages.server.databases.explorer.rows.saved', { rows: tItem('row', affected) }), 'success');
      reset();
      invalidate();
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
    }
    setSaving(false);
  };

  const toPayload = (values: [string, z.infer<typeof serverDatabaseQueryValueSchema>][]) =>
    values
      .filter(([column]) => editableColumns.has(column))
      .map(([column, value]) => ({
        column,
        value: value.type === 'null' ? null : value.value,
      }));

  const doSave = () =>
    runMutation(async () => {
      let affected = 0;

      if (ghosts.length > 0) {
        affected += await api.insertRows({
          schema: table.schema,
          table: table.name,
          rows: ghosts.map((values) => ({ values: toPayload(Object.entries(values)) })),
        });

        setGhosts([]);
        invalidate();
      }

      if (pendingEdits.length > 0) {
        affected += await api.updateRows({
          schema: table.schema,
          table: table.name,
          rows: pendingEdits.map(({ keys, values }) => ({ keys, values: toPayload(values) })),
        });
      }

      return affected;
    });

  const doDelete = async () => {
    await runMutation(() =>
      api.deleteRows({
        schema: table.schema,
        table: table.name,
        rows: rowIds.flatMap((rowId, rowIndex) => {
          const keys = rowKeys[rowIndex];

          return keys && rowId !== null && selectedIds.has(rowId) ? [{ keys }] : [];
        }),
      }),
    );

    setOpenModal(null);
  };

  const hasPrevious = offset > 0 && !loading;
  const hasNext = !loading && (loaded.rows.length >= ROWS_PER_PAGE || loaded.truncated);

  const goFirst = () => {
    setPrevious([]);
    setOffset(0);
  };

  const goPrevious = () => {
    const stack = [...previous];
    const target = stack.pop();

    setPrevious(stack);
    setOffset(target ?? Math.max(0, offset - ROWS_PER_PAGE));
  };

  const goNext = () => {
    setPrevious([...previous, offset]);
    setOffset(offset + loaded.rows.length);
  };

  useKeyboardShortcuts({
    shortcuts: [
      { id: 'table.firstPage', callback: () => offset > 0 && goFirst() },
      { id: 'table.previousPage', callback: () => hasPrevious && goPrevious() },
      { id: 'table.nextPage', callback: () => hasNext && goNext() },
    ],
  });

  const onSort = (column: string) => {
    setParams((params) => {
      params.set('sort', column);

      if (orderBy === column && !descending) {
        params.set('desc', '1');
      } else {
        params.delete('desc');
      }

      params.delete('offset');
    });
  };

  return (
    <Stack gap='sm'>
      <Group justify='space-between'>
        <Group gap='sm'>
          <Text size='sm' fw={500} ff='monospace' className='max-w-64 truncate'>
            {tableIdentity(table)}
          </Text>
          <DatabaseTableFilters table={table} filters={filters} onChange={setFilters} />
        </Group>
        <Group gap='sm'>
          {rowsEditable && (
            <>
              {dirtyCount > 0 && (
                <>
                  <Button color='gray' disabled={saving} onClick={reset}>
                    {t('common.button.discard', {})}
                  </Button>
                  <Button color='blue' loading={saving} onClick={doSave}>
                    {t('pages.server.databases.explorer.button.save', { changes: tItem('change', dirtyCount) })}
                  </Button>
                </>
              )}
              <Button
                color='blue'
                onClick={() => setGhosts((prev) => [...prev, {}])}
                leftSection={<FontAwesomeIcon icon={faPlus} />}
              >
                {t('pages.server.databases.explorer.button.newRow', {})}
              </Button>
              {selectedIds.size > 0 && (
                <Button
                  color='red'
                  loading={saving}
                  onClick={() => setOpenModal('deleteRows')}
                  leftSection={<FontAwesomeIcon icon={faTrash} />}
                >
                  {t('pages.server.databases.explorer.button.deleteRows', { rows: selectedIds.size })}
                </Button>
              )}
            </>
          )}
          <Group gap='xs'>
            <Tooltip label={t('pages.server.databases.explorer.button.previous', {})}>
              <ActionIcon variant='default' size='input-sm' disabled={!hasPrevious} onClick={goPrevious}>
                <FontAwesomeIcon icon={faChevronLeft} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t('pages.server.databases.explorer.button.next', {})}>
              <ActionIcon variant='default' size='input-sm' disabled={!hasNext} onClick={goNext}>
                <FontAwesomeIcon icon={faChevronRight} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>
      </Group>

      <DatabaseResultSet
        key={tableIdentity(table)}
        result={loaded}
        sort={{ orderBy, descending, onSort }}
        editing={
          rowsEditable
            ? {
                editableColumns,
                rowIds,
                isDirty: (rowId, column) => edits[rowId]?.[column] !== undefined,
                onChange: (rowId, column, value) =>
                  setEdits((prev) => ({
                    ...prev,
                    [rowId]: { ...prev[rowId], [column]: value },
                  })),
                selected: selectedIds,
                onSelectRow: (rowId, isSelected) =>
                  setSelected((prev) => {
                    if (prev.has(rowId) === isSelected) return prev;

                    const next = new Set(prev);
                    if (isSelected) {
                      next.add(rowId);
                    } else {
                      next.delete(rowId);
                    }

                    return next;
                  }),
                onToggleAll: () =>
                  setSelected(selectedIds.size === selectableIds.length ? new Set() : new Set(selectableIds)),
                onSelectedStart,
                onSelected,
                ghosts,
                ghostPlaceholder: t('pages.server.databases.explorer.rows.insert.default', {}),
                onGhostChange: (index, column, value) =>
                  setGhosts((prev) => prev.map((row, at) => (at === index ? { ...row, [column]: value } : row))),
                onGhostRemove: (index) => setGhosts((prev) => prev.filter((_, at) => at !== index)),
              }
            : undefined
        }
        loading={loading}
        error={error ? httpErrorToHuman(error) : null}
      />

      <Group justify='space-between'>
        <Text size='sm' c='dimmed'>
          {loaded.rows.length > 0
            ? t('pages.server.databases.explorer.rows.range', {
                start: options.offset + 1,
                end: options.offset + loaded.rows.length,
              })
            : ''}
        </Text>
        <Group>
          <Button color='gray' disabled={!hasPrevious} onClick={goPrevious}>
            {t('pages.server.databases.explorer.button.previous', {})}
          </Button>
          <Button color='gray' disabled={!hasNext} onClick={goNext}>
            {t('pages.server.databases.explorer.button.next', {})}
          </Button>
        </Group>
      </Group>

      <ConfirmationModal
        opened={openModal === 'deleteRows'}
        onClose={() => setOpenModal(null)}
        title={t('pages.server.databases.explorer.modal.deleteRows.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={doDelete}
      >
        {t('pages.server.databases.explorer.modal.deleteRows.content', {
          rows: tItem('row', selectedIds.size),
          table: tableIdentity(table),
        }).md()}
      </ConfirmationModal>
    </Stack>
  );
}
