import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import Button from '@/elements/buttons/Button.tsx';
import Popover from '@/elements/overlays/Popover.tsx';
import Text from '@/elements/typography/Text.tsx';
import { CRON_WEEKDAYS, getLocalizedCronWeekdays } from '@/lib/cron.ts';
import { useUserSetting } from '@/lib/userSettings.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Schedule } from '../types.ts';
import { nextScheduleRun } from '../lib/runs.ts';
import { useServerTimezone } from '../lib/useServerTimezone.ts';
import CalendarLegend from './CalendarLegend.tsx';
import CalendarToolbar from './CalendarToolbar.tsx';
import DayView from './DayView.tsx';
import { getFormats } from './formats.ts';
import {
  CalendarEntry,
  CalendarSchedule,
  CalendarView,
  calendarViews,
  getCalendarDays,
  getCalendarSchedules,
  getDensity,
  getRange,
  getToday,
  moveBy,
} from './model.ts';
import MonthView from './MonthView.tsx';
import RunDetails from './RunDetails.tsx';
import WeekView from './WeekView.tsx';
import { DAY, fromWall, getZoneSegments, toWall } from './zone.ts';

const viewSchema = z.enum(calendarViews);
const REFRESH_MS = 30_000;

const nowInSeconds = () => Math.floor(Date.now() / 1000);

function firstRunAfter(sources: CalendarSchedule[], timezone: string, after: Date): number | undefined {
  return sources
    .flatMap(({ schedule }) => nextScheduleRun({ ...schedule, enabled: true }, timezone, after)?.getTime() ?? [])
    .sort((a, b) => a - b)[0];
}

interface CalendarProps {
  schedules: Schedule[];
  compact: boolean;
}

export default function Calendar({ schedules, compact }: CalendarProps) {
  const { t, language } = useTranslations();
  const serverTimezone = useServerTimezone();
  const ownTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const area = useRef<HTMLDivElement>(null);
  const [view, setView] = useUserSetting<CalendarView>('schedules::calendar_view', viewSchema, 'month');
  const [ownTime, setOwnTime] = useState(false);
  const [showDisabled, setShowDisabled] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [now, setNow] = useState(nowInSeconds);
  const [selected, setSelected] = useState<{
    entry: CalendarEntry;
    target: HTMLElement;
    rect: Record<string, number>;
  } | null>(null);

  const timezone = ownTime ? ownTimezone : serverTimezone;
  const today = getToday(timezone, now);
  const [current, setCurrent] = useState(today);

  useEffect(() => {
    const timer = setInterval(() => setNow(nowInSeconds()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const formats = useMemo(() => getFormats(language), [language]);
  const firstWeekday = useMemo(() => CRON_WEEKDAYS.indexOf(getLocalizedCronWeekdays(language)[0].value), [language]);

  const sources = useMemo(() => getCalendarSchedules(schedules), [schedules]);
  const [first, end] = getRange(view, current, firstWeekday);
  const zones = useMemo(() => ({ server: serverTimezone, display: timezone }), [serverTimezone, timezone]);
  const allDays = useMemo(() => getCalendarDays(sources, zones, [first, end], now), [sources, zones, first, end, now]);

  const available = sources.filter(({ schedule }) => schedule.enabled || showDisabled);
  const visible = new Set(available.map(({ schedule }) => schedule.uuid).filter((uuid) => !hidden.has(uuid)));
  const days = allDays.map(({ day, entries }) => ({
    day,
    entries: entries.filter(({ source }) => visible.has(source.schedule.uuid)),
  }));

  const isEmpty = days.every(({ entries }) => entries.length === 0);
  const endOfRange = fromWall(getZoneSegments(timezone, (end - 2) * DAY, (end + 2) * DAY), end * DAY);
  const nextRun = isEmpty
    ? firstRunAfter(
        available.filter(({ schedule }) => visible.has(schedule.uuid)),
        serverTimezone,
        new Date((endOfRange - 1) * 1000),
      )
    : undefined;
  const nextRunDay = nextRun === undefined ? null : getToday(timezone, Math.floor(nextRun / 1000));

  const untimed = schedules.filter(({ uuid }) => !sources.some(({ schedule }) => schedule.uuid === uuid));
  const hasDisabled = sources.some(({ schedule }) => !schedule.enabled);

  // the past holds nothing, schedules may have looked different back then
  const isFirstPeriod = view === 'month' ? moveBy('month', current, 0) <= today : first <= today;
  const wallNow = toWall(getZoneSegments(timezone, now, now + 1), now);

  const open = (day: number, nextView = view) => {
    setSelected(null);
    setCurrent(Math.max(day, today));
    setView(nextView);
  };
  const openDay = (day: number) => {
    setSelected(null);
    setCurrent(day);
    setView('day');
  };

  const move = (amount: number) => {
    if (amount < 0 && isFirstPeriod) return;
    open(moveBy(view, current, amount));
  };

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || selected) return;
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;

    if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'ArrowRight') move(1);
    else return;

    e.preventDefault();
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const select = (entry: CalendarEntry, target: HTMLElement) => {
    if (!area.current) return;

    const container = area.current.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    setSelected({
      entry,
      target,
      rect: { left: rect.left - container.left, top: rect.top - container.top, width: rect.width, height: rect.height },
    });
  };

  const toggle = (uuid: string) => {
    setSelected(null);
    setHidden((previous) => {
      const next = new Set(previous);
      if (!next.delete(uuid)) next.add(uuid);
      return next;
    });
  };

  const title =
    view === 'month'
      ? formats.month(current)
      : view === 'week'
        ? formats.dates(first, end - 1)
        : formats.fullDate(current);

  return (
    <div className='flex flex-col gap-3'>
      <CalendarToolbar
        title={title}
        view={view}
        canGoBack={!isFirstPeriod}
        canUseOwnTime={ownTimezone !== serverTimezone}
        ownTime={ownTime}
        onMove={move}
        onToday={() => open(today)}
        onViewChange={(next) => open(current, next)}
        onOwnTimeChange={(next) => {
          setSelected(null);
          setOwnTime(next);
        }}
      />

      <CalendarLegend
        sources={available}
        visible={visible}
        hasDisabled={hasDisabled}
        showDisabled={showDisabled}
        onToggle={toggle}
        onShowDisabledChange={(next) => {
          setSelected(null);
          setShowDisabled(next);
        }}
      />

      <div ref={area} className='relative h-[clamp(18rem,calc(90dvh-15rem),48rem)]'>
        {view === 'month' ? (
          <MonthView
            days={days}
            current={current}
            today={today}
            formats={formats}
            compact={compact}
            onSelect={select}
            onOpenDay={openDay}
          />
        ) : view === 'week' ? (
          <WeekView
            days={days}
            today={today}
            currentHour={Math.floor((wallNow % DAY) / 3600)}
            formats={formats}
            onSelect={select}
            onOpenDay={openDay}
          />
        ) : (
          <DayView
            day={days[0]}
            progress={current === today ? (wallNow % DAY) / DAY : null}
            formats={formats}
            getDensity={(entry) => getDensity(entry, zones, now)}
            onSelect={select}
          />
        )}

        {isEmpty && (
          <div className='pointer-events-none absolute inset-0 flex items-center justify-center'>
            <div className='pointer-events-auto flex flex-col items-center gap-2 rounded-md border border-(--mantine-color-default-border) bg-(--mantine-color-body) px-6 py-4 shadow-md'>
              <Text>{t('pages.server.schedules.calendar.empty', {})}</Text>
              {nextRunDay !== null && (
                <Button size='xs' variant='default' onClick={() => open(nextRunDay)}>
                  {t('pages.server.schedules.calendar.goToNext', { date: formats.dates(nextRunDay, nextRunDay) })}
                </Button>
              )}
            </div>
          </div>
        )}

        {selected && (
          <Popover
            opened
            withArrow
            trapFocus
            width={320}
            onChange={(opened) => {
              if (opened) return;
              if (!document.activeElement || document.activeElement.closest('[data-run-details]'))
                selected.target.focus();
              setSelected(null);
            }}
            position='bottom'
          >
            <Popover.Target>
              <div className='pointer-events-none absolute' style={selected.rect} />
            </Popover.Target>
            <Popover.Dropdown data-run-details>
              <RunDetails entry={selected.entry} formats={formats} />
            </Popover.Dropdown>
          </Popover>
        )}
      </div>

      <Text size='xs' c='dimmed'>
        {t('pages.server.schedules.calendar.timezoneNote', { timezone })}
        {untimed.length > 0 &&
          ` ${t('pages.server.schedules.calendar.untimed', {
            schedules: untimed.map(({ name }) => name).join(', '),
          })}`}
      </Text>
    </div>
  );
}
