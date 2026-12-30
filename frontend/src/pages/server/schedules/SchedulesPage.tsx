import { faCalendarDays, faPlus, faStopwatch, faUpload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, useRef, useState } from 'react';
import getSchedules from '@/api/server/schedules/getSchedules.ts';
import Button from '@/elements/buttons/Button.tsx';
import ServerContentContainer from '@/elements/containers/ServerContentContainer.tsx';
import { NoItems, Pagination } from '@/elements/data-display/Table.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ImportOverlay from '@/elements/ImportOverlay.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useImportDragAndDrop } from '@/plugins/import/useImportDragAndDrop.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import { applyScheduleCompletion } from '@/stores/slices/server/schedules.ts';
import CalendarModal from './calendar/CalendarModal.tsx';
import { useAllSchedules, useScheduleNames } from './lib/useAllSchedules.ts';
import CreateScheduleModal from './list/CreateScheduleModal.tsx';
import ScheduleBulkBar from './list/ScheduleBulkBar.tsx';
import ScheduleItem from './list/ScheduleItem.tsx';
import UpcomingRuns from './list/UpcomingRuns.tsx';
import { useScheduleImport } from './list/useScheduleImport.ts';

export default function SchedulesPage() {
  const { t, tItem } = useTranslations();
  const server = useServerStore((state) => state.server);
  const completions = useServerStore((state) => state.scheduleCompletions);
  const fileInput = useRef<HTMLInputElement>(null);
  const [creating, setCreating] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const canCreate = useServerCan('schedules.create');
  const canSelect = useServerCan(['schedules.update', 'schedules.delete']);

  const {
    data: page,
    loading,
    error,
    search,
    setSearch,
    setPage,
    setPerPage,
    refetch,
    invalidate,
    isEmptyUnfiltered,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.server(server.uuid).schedules.all(),
    fetcher: (page, search, perPage) => getSchedules(server.uuid, page, search, perPage),
    backgroundRefetch: true,
  });

  const { data: allSchedules } = useAllSchedules();
  const scheduleNames = useScheduleNames(allSchedules);

  const schedules = useMemo(
    () => (page?.data ?? []).map((schedule) => applyScheduleCompletion(schedule, completions)),
    [page?.data, completions],
  );

  const { selected, toggle, clear } = useTableSelection({ items: schedules, shortcuts: canSelect });

  const limit = server.featureLimits.schedules;
  const total = allSchedules?.length ?? page?.total ?? 0;
  const atLimit = total >= limit;
  const limitLabel = t('common.tooltip.limitReached.server', { items: tItem('schedule', limit) });

  const importFile = useScheduleImport(invalidate);
  const { isDragging } = useImportDragAndDrop({
    onDrop: (files) => Promise.all(files.map(importFile)),
    enabled: canCreate && !atLimit,
  });

  const createButtons = canCreate && (
    <>
      <ConditionalTooltip enabled={atLimit} label={limitLabel}>
        <Button
          variant='default'
          disabled={atLimit}
          leftSection={<FontAwesomeIcon icon={faUpload} />}
          onClick={() => fileInput.current?.click()}
        >
          {t('common.button.import', {})}
        </Button>
      </ConditionalTooltip>
      <ConditionalTooltip enabled={atLimit} label={limitLabel}>
        <Button disabled={atLimit} leftSection={<FontAwesomeIcon icon={faPlus} />} onClick={() => setCreating(true)}>
          {t('common.button.create', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );

  return (
    <ServerContentContainer
      title={t('pages.server.schedules.title', {})}
      subtitle={t('common.label.limitUsage.created', { current: total, max: limit })}
      search={search}
      setSearch={isEmptyUnfiltered ? undefined : setSearch}
      contentRight={
        isEmptyUnfiltered ? undefined : (
          <>
            <Button
              variant='default'
              disabled={!allSchedules}
              leftSection={<FontAwesomeIcon icon={faCalendarDays} />}
              onClick={() => setCalendarOpen(true)}
            >
              {t('pages.server.schedules.calendar.button', {})}
            </Button>
            {createButtons}
          </>
        )
      }
      registry={window.extensionContext.extensionRegistry.pages.server.schedules.container}
    >
      <ImportOverlay visible={isDragging} title={t('pages.server.schedules.dropzone.title', {})} />
      <input
        ref={fileInput}
        hidden
        multiple
        type='file'
        accept='.json,.yml,.yaml'
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = '';
          files.forEach(importFile);
        }}
      />
      <CalendarModal schedules={allSchedules ?? []} opened={calendarOpen} onClose={() => setCalendarOpen(false)} />
      <CreateScheduleModal opened={creating} onClose={() => setCreating(false)} />
      <ScheduleBulkBar
        schedules={selected.values()}
        onFinished={() => {
          clear();
          invalidate();
        }}
      />

      {error ? (
        <ErrorState error={error} onRetry={refetch} retrying={loading} />
      ) : !page ? (
        <Spinner.Centered />
      ) : isEmptyUnfiltered ? (
        <EmptyState
          icon={faStopwatch}
          title={t('pages.server.schedules.empty.title', {})}
          description={
            canCreate
              ? t('pages.server.schedules.empty.description', {})
              : t('pages.server.schedules.empty.descriptionReadOnly', {})
          }
        >
          <div className='flex justify-center gap-3'>{createButtons}</div>
        </EmptyState>
      ) : (
        <>
          {!search && <UpcomingRuns schedules={allSchedules ?? []} />}

          {schedules.length === 0 ? (
            <NoItems />
          ) : (
            <div className='flex flex-col gap-2' aria-busy={loading}>
              {schedules.map((schedule) => (
                <ScheduleItem
                  key={schedule.uuid}
                  schedule={schedule}
                  scheduleNames={scheduleNames}
                  selected={selected.has(schedule.uuid)}
                  onSelectedChange={canSelect ? (next, range) => toggle(schedule, next, range) : undefined}
                />
              ))}
            </div>
          )}

          <Pagination data={page} onPageSelect={setPage} onPerPageSelect={setPerPage} error={error} mt='md' />
        </>
      )}
    </ServerContentContainer>
  );
}
