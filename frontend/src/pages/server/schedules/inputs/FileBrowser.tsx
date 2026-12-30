import { Anchor } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { join } from 'pathe';
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import Breadcrumbs from '@/elements/data-display/Breadcrumbs.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import FileBrowserRow, { FileSelection } from './FileBrowserRow.tsx';
import { FolderEntry, folderListingQuery } from './useFileMatches.ts';

interface FileBrowserProps extends FileSelection {
  serverUuid: string;
  root: string;
}

export default function FileBrowser({ serverUuid, root, ...selection }: FileBrowserProps) {
  const { picked, matched } = selection;
  const { t } = useTranslations();
  const [folder, setFolder] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusAfterLoad = useRef<{ name: string | null } | null>(null);

  const { data, isPending, isError } = useQuery(folderListingQuery(serverUuid, join(root, folder)));

  const entries = useMemo(
    () =>
      (data?.entries ?? []).toSorted(
        (a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name),
      ),
    [data],
  );

  const selected = useMemo(() => new Set([...picked, ...matched.keys()]), [picked, matched]);
  const segments = folder.split('/').filter(Boolean);
  const activeName = entries.some((entry) => entry.name === active) ? active : entries[0]?.name;

  const pathOf = (entry: FolderEntry) => (folder ? `${folder}/${entry.name}` : entry.name);

  const rows = () => [...(list.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];

  useEffect(() => {
    if (isPending || !focusAfterLoad.current) return;

    const { name } = focusAfterLoad.current;
    focusAfterLoad.current = null;
    if (document.activeElement !== list.current) return;

    const target = rows().find((row) => row.dataset.row === name) ?? rows()[0];
    target?.focus();
  }, [isPending, folder]);

  const openWithKeyboard = (path: string, name: string | null) => {
    focusAfterLoad.current = { name };
    list.current?.focus();
    setFolder(path);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const target = event.target as HTMLElement;
    const row = target.closest('li')?.querySelector<HTMLElement>('[data-row]');
    const entry = entries.find((other) => other.name === row?.dataset.row);
    const all = rows();
    const index = row ? all.indexOf(row) : -1;

    switch (event.key) {
      case 'ArrowDown':
        all[Math.min(index + 1, all.length - 1)]?.focus();
        break;
      case 'ArrowUp':
        all[Math.max(index - 1, 0)]?.focus();
        break;
      case 'Home':
        all[0]?.focus();
        break;
      case 'End':
        all.at(-1)?.focus();
        break;
      case 'ArrowRight':
        if (entry?.directory) openWithKeyboard(pathOf(entry), null);
        else target.closest('li')?.querySelector<HTMLElement>('[data-add-extension]')?.focus();
        break;
      case 'ArrowLeft':
        if (row && target.hasAttribute('data-add-extension')) row.focus();
        else if (folder) openWithKeyboard(segments.slice(0, -1).join('/'), segments.at(-1) ?? null);
        break;
      case 'Enter':
        if (target !== row || !entry?.directory) return;
        openWithKeyboard(pathOf(entry), null);
        break;
      case ' ':
        if (target !== row || !entry?.directory) return;
        target.closest('li')?.querySelector<HTMLInputElement>('input')?.click();
        break;
      default:
        return;
    }

    event.preventDefault();
  };

  return (
    <div className='border border-(--mantine-color-default-border) rounded-md overflow-hidden'>
      <div className='px-3 py-2 border-b border-(--mantine-color-default-border) bg-(--mantine-color-body)'>
        <Breadcrumbs separatorMargin='xs'>
          {['', ...segments].map((segment, index) => {
            const target = segments.slice(0, index).join('/');
            const name = index === 0 ? t('pages.server.schedules.files.root', {}) : segment;

            return target === folder ? (
              <span key={target} className='text-sm'>
                {name}
              </span>
            ) : (
              <Anchor key={target} component='button' type='button' size='sm' onClick={() => setFolder(target)}>
                {name}
              </Anchor>
            );
          })}
        </Breadcrumbs>
      </div>

      <div
        ref={list}
        role='group'
        aria-label={t('pages.server.schedules.files.listLabel', {})}
        tabIndex={-1}
        className='overflow-y-auto max-h-64 bg-(--mantine-color-default) outline-none'
        onKeyDown={onKeyDown}
      >
        {isPending ? (
          <Spinner.Centered size={20} />
        ) : isError || entries.length === 0 ? (
          <Text size='sm' c='dimmed' px='sm' py='sm'>
            {isError ? t('pages.server.schedules.files.folderFailed', {}) : t('common.label.emptyDirectory', {})}
          </Text>
        ) : (
          <ul>
            {entries.map((entry) => (
              <FileBrowserRow
                key={entry.name}
                {...selection}
                entry={entry}
                folder={folder}
                path={pathOf(entry)}
                selected={selected}
                active={entry.name === activeName}
                onFocus={() => setActive(entry.name)}
                onOpen={() => setFolder(pathOf(entry))}
              />
            ))}
          </ul>
        )}
      </div>

      {data?.truncated && (
        <Text
          size='xs'
          c='dimmed'
          px='sm'
          py={6}
          className='border-t border-(--mantine-color-default-border) bg-(--mantine-color-body)'
        >
          {t('pages.server.schedules.files.folderCut', { count: data.entries.length })}
        </Text>
      )}
    </div>
  );
}
