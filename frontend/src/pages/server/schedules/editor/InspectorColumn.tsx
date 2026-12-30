import {
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
  RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { z } from 'zod';
import Card from '@/elements/data-display/Card.tsx';
import { removeUserSetting, setUserSettingLocal, useUserSetting } from '@/lib/userSettings.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const WIDTH_KEY = 'schedules::inspector_width';
const widthSchema = z.number().positive().nullable();

const WIDTH_PROPERTY = '--inspector-width';
const DEFAULT_WIDTH = '24rem';
const MIN_WIDTH_REM = 18;
const FLOW_WIDTH_REM = 22;

const getRem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

const clampWidth = (grid: HTMLElement, width: number) => {
  const minimum = MIN_WIDTH_REM * getRem();
  const maximum = Math.max(minimum, grid.clientWidth - FLOW_WIDTH_REM * getRem());

  return Math.round(Math.min(maximum, Math.max(minimum, width)));
};

export function useInspectorWidth() {
  const gridRef = useRef<HTMLDivElement>(null);
  const [width] = useUserSetting(WIDTH_KEY, widthSchema, null);

  const setInspectorWidth = useCallback((next: number | null) => {
    if (next === null) removeUserSetting(WIDTH_KEY);
    else setUserSettingLocal(WIDTH_KEY, next);
  }, []);

  const gridStyle = {
    [WIDTH_PROPERTY]: width === null ? DEFAULT_WIDTH : `${width}px`,
    '--inspector-columns': `minmax(0, 1fr) clamp(${MIN_WIDTH_REM}rem, var(${WIDTH_PROPERTY}), calc(100% - ${FLOW_WIDTH_REM}rem))`,
  } as CSSProperties;

  return { gridRef, gridStyle, setInspectorWidth };
}

interface ResizeHandleProps {
  gridRef: RefObject<HTMLDivElement | null>;
  onResize: (width: number | null) => void;
}

function ResizeHandle({ gridRef, onResize }: ResizeHandleProps) {
  const { t } = useTranslations();
  const drag = useRef<{ startX: number; startWidth: number; width: number } | null>(null);
  const [resizing, setResizing] = useState(false);

  useEffect(() => {
    if (!resizing) return;

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [resizing]);

  const panelWidth = (handle: HTMLElement) => handle.parentElement?.getBoundingClientRect().width ?? 0;

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const width = panelWidth(event.currentTarget);
    drag.current = { startX: event.clientX, startWidth: width, width };
    setResizing(true);
  };

  const move = (event: PointerEvent) => {
    const grid = gridRef.current;
    if (!drag.current || !grid) return;

    drag.current.width = clampWidth(grid, drag.current.startWidth + drag.current.startX - event.clientX);
    grid.style.setProperty(WIDTH_PROPERTY, `${drag.current.width}px`);
  };

  const finish = () => {
    if (!drag.current) return;

    const { startWidth, width } = drag.current;
    drag.current = null;
    setResizing(false);
    if (width !== startWidth) onResize(width);
  };

  const resizeWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    const grid = gridRef.current;
    if (!grid || !['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;

    event.preventDefault();
    if (event.key === 'Home') {
      onResize(null);
      return;
    }

    const step = 2 * getRem() * (event.key === 'ArrowLeft' ? 1 : -1);
    onResize(clampWidth(grid, panelWidth(event.currentTarget) + step));
  };

  return (
    <div
      role='separator'
      tabIndex={0}
      aria-orientation='vertical'
      aria-label={t('pages.server.schedules.editor.inspector.resize', {})}
      title={t('pages.server.schedules.editor.inspector.resize', {})}
      className='group absolute inset-y-0 -left-6 flex w-6 cursor-col-resize touch-none items-center justify-center focus-visible:outline-none'
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={finish}
      onDoubleClick={() => onResize(null)}
      onKeyDown={resizeWithKeyboard}
    >
      <div
        className={`h-12 w-1 rounded-full transition-colors ${
          resizing
            ? 'bg-(--mantine-primary-color-filled)'
            : 'bg-(--mantine-color-default-border) group-hover:bg-(--mantine-primary-color-filled) group-focus-visible:bg-(--mantine-primary-color-filled)'
        }`}
      />
    </div>
  );
}

const EDGE_REM = 1;
const MIN_HEIGHT_REM = 16;

export default function InspectorColumn({ children, ...handle }: ResizeHandleProps & { children: ReactNode }) {
  const { getParent } = useCurrentWindow();
  const column = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = column.current;
    if (!element) return;

    const update = () => {
      const bottom = getParent()?.getBoundingClientRect().bottom ?? window.innerHeight;
      const height = Math.max(
        bottom - element.getBoundingClientRect().top - EDGE_REM * getRem(),
        MIN_HEIGHT_REM * getRem(),
      );
      element.style.setProperty('--inspector-height', `${Math.floor(height)}px`);
    };

    const observer = new ResizeObserver(update);
    observer.observe(getParent() ?? document.body);
    window.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update);
    update();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('resize', update);
    };
  }, [getParent]);

  return (
    <div ref={column} data-panel className='sticky top-4 min-w-0'>
      <ResizeHandle {...handle} />
      <Card className='max-h-(--inspector-height) overflow-y-auto! [--inspector-background:var(--mantine-color-default)] [--inspector-inset:-1rem]'>
        {children}
      </Card>
    </div>
  );
}
