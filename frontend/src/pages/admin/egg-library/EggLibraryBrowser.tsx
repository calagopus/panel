import { faArrowLeft, faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import { NoItems } from '@/elements/data-display/Table.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { isOverlayKeyEvent } from '@/lib/dom/overlayFocus.ts';
import { isActiveWindow } from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const SELECTED_PARAM = 'egg';

export interface EggLibraryBrowserProps<T> {
  items: T[];
  getKey: (item: T) => string;
  renderCard: (item: T, open: () => void) => ReactNode;
  renderDetail: (item: T) => ReactNode;
  footer?: ReactNode;
}

export default function EggLibraryBrowser<T>({
  items,
  getKey,
  renderCard,
  renderDetail,
  footer,
}: EggLibraryBrowserProps<T>) {
  const { t } = useTranslations();
  const { id: windowId } = useCurrentWindow();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const cardRefs = useRef(new Map<string, HTMLDivElement>());
  const gridParams = useRef<string | null>(null);
  const [refocusKey, setRefocusKey] = useState<string | null>(null);

  // the open egg stays open when a refetch drops it from the current page
  const selectedKey = searchParams.get(SELECTED_PARAM);
  const listed = selectedKey ? (items.find((item) => getKey(item) === selectedKey) ?? null) : null;
  const [retained, setRetained] = useState<T | null>(null);
  const selected = listed ?? (retained && getKey(retained) === selectedKey ? retained : null);
  const index = listed ? items.indexOf(listed) : -1;

  useEffect(() => {
    if (listed) setRetained(listed);
  }, [listed]);

  const getGridParams = () => {
    const params = new URLSearchParams(searchParams);
    params.delete(SELECTED_PARAM);
    return params.toString();
  };

  const select = (item: T | null, replace: boolean) => {
    if (item) setRetained(item);

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (item) next.set(SELECTED_PARAM, getKey(item));
        else next.delete(SELECTED_PARAM);
        return next;
      },
      { replace },
    );
  };

  const open = (item: T) => {
    gridParams.current = getGridParams();
    select(item, false);
    window.scrollTo({ top: 0 });
  };

  const close = () => {
    if (selected) setRefocusKey(getKey(selected));

    const canGoBack = gridParams.current === getGridParams();
    gridParams.current = null;

    if (canGoBack) {
      navigate(-1);
    } else {
      select(null, true);
    }
  };

  const step = (offset: number) => {
    const item = items[index + offset];
    if (index === -1 || !item) return;

    select(item, true);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!selected) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!isActiveWindow(windowId)) return;

      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]') || isOverlayKeyEvent(event)) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

      if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'Escape') close();
      else return;

      event.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    // wait for the grid to replace the detail view
    if (!refocusKey || selected) return;

    const card = cardRefs.current.get(refocusKey);
    card?.querySelector<HTMLElement>('[data-egg-open]')?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'center' });
    setRefocusKey(null);
  }, [refocusKey, selected]);

  if (selected) {
    return (
      <div className='flex flex-col gap-3'>
        <div className='flex items-center justify-between gap-2'>
          <Button variant='subtle' leftSection={<FontAwesomeIcon icon={faArrowLeft} />} onClick={close}>
            {t('common.button.back', {})}
          </Button>

          {index !== -1 && items.length > 1 && (
            <div className='flex items-center gap-1'>
              <span className='mr-2 text-sm text-(--mantine-color-dimmed) tabular-nums'>
                {index + 1} / {items.length}
              </span>
              <Tooltip label={t('common.button.previous', {})}>
                <ActionIcon
                  variant='default'
                  size='input-sm'
                  disabled={index === 0}
                  onClick={() => step(-1)}
                  aria-label={t('common.button.previous', {})}
                >
                  <FontAwesomeIcon icon={faChevronLeft} />
                </ActionIcon>
              </Tooltip>
              <Tooltip label={t('common.button.next', {})}>
                <ActionIcon
                  variant='default'
                  size='input-sm'
                  disabled={index === items.length - 1}
                  onClick={() => step(1)}
                  aria-label={t('common.button.next', {})}
                >
                  <FontAwesomeIcon icon={faChevronRight} />
                </ActionIcon>
              </Tooltip>
            </div>
          )}
        </div>

        <Card key={getKey(selected)} padding={0}>
          {renderDetail(selected)}
        </Card>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-3'>
      {items.length === 0 ? (
        <Card>
          <NoItems />
        </Card>
      ) : (
        <div className='grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-3'>
          {items.map((item) => {
            const key = getKey(item);

            return (
              <div
                key={key}
                ref={(element) => {
                  if (element) cardRefs.current.set(key, element);
                  else cardRefs.current.delete(key);
                }}
              >
                {renderCard(item, () => open(item))}
              </div>
            );
          })}
        </div>
      )}
      {footer}
    </div>
  );
}
