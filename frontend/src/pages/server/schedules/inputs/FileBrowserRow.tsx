import { faAsterisk, faFile, faFolder } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { FolderEntry } from './useFileMatches.ts';
import { coveringParent, escapePattern } from '../lib/wildcards.ts';

function extensionOf({ name, directory }: FolderEntry) {
  const dot = name.lastIndexOf('.');
  return directory || dot <= 0 || dot === name.length - 1 ? null : name.slice(dot + 1);
}

export interface FileSelection {
  picked: ReadonlySet<string>;
  matched: ReadonlyMap<string, string>;
  patterns: ReadonlySet<string>;
  onToggle: (path: string, selected: boolean) => void;
  onAddPattern: (pattern: string) => void;
}

interface FileBrowserRowProps extends FileSelection {
  entry: FolderEntry;
  folder: string;
  path: string;
  selected: ReadonlySet<string>;
  active: boolean;
  onFocus: () => void;
  onOpen: () => void;
}

export default function FileBrowserRow({
  entry,
  folder,
  path,
  selected,
  picked,
  matched,
  patterns,
  active,
  onFocus,
  onOpen,
  onToggle,
  onAddPattern,
}: FileBrowserRowProps) {
  const { t } = useTranslations();

  const parent = coveringParent(path, selected);
  const pattern = matched.get(path);
  const isPicked = picked.has(path);
  const checked = isPicked || pattern !== undefined || parent !== null;
  const partial = !checked && entry.directory && [...selected].some((other) => other.startsWith(`${path}/`));

  const extension = extensionOf(entry);
  const extensionPattern = extension && `${folder ? `${escapePattern(folder)}/` : ''}*.${escapePattern(extension)}`;

  const reason =
    parent !== null
      ? t('pages.server.schedules.files.includedWith', { folder: parent })
      : pattern !== undefined
        ? t('pages.server.schedules.files.matchedBy', { pattern })
        : partial
          ? t('pages.server.schedules.files.partial', {})
          : null;

  const byPattern = parent === null && pattern !== undefined;
  const locked = checked && !isPicked;
  const toggle = () => !locked && onToggle(path, !isPicked);

  return (
    <li
      className='group flex items-center gap-2.5 px-3 min-h-8 text-sm hover:bg-(--mantine-color-default-hover) -outline-offset-2 has-[[data-row]:focus-visible]:outline-2 has-[[data-row]:focus-visible]:outline-(--mantine-primary-color-filled)'
      onFocus={onFocus}
    >
      <Checkbox
        size='xs'
        tabIndex={-1}
        aria-label={entry.name}
        checked={checked}
        indeterminate={partial}
        disabled={locked}
        onChange={toggle}
      />
      <button
        type='button'
        className='flex flex-1 min-w-0 items-center gap-2 py-1.5 text-left cursor-pointer outline-none'
        data-row={entry.name}
        tabIndex={active ? 0 : -1}
        aria-pressed={partial ? 'mixed' : checked}
        onClick={() => (entry.directory ? onOpen() : toggle())}
      >
        <FontAwesomeIcon
          icon={entry.directory ? faFolder : faFile}
          className='shrink-0 text-(--mantine-color-dimmed)'
        />
        <span className='truncate' title={entry.name}>
          {entry.name}
        </span>
      </button>
      {reason && (
        <Tooltip
          multiline
          maw={320}
          innerClassName='max-w-[45%] shrink-0'
          label={
            byPattern ? (
              <>
                <div className='font-semibold break-all'>{reason}</div>
                {t('pages.server.schedules.files.patternExplanation', {})}
              </>
            ) : (
              reason
            )
          }
        >
          <Text size='xs' c='dimmed' truncate className={byPattern ? 'cursor-help' : undefined}>
            {reason}
          </Text>
        </Tooltip>
      )}
      {extensionPattern && !checked && !patterns.has(extensionPattern) && (
        <Tooltip label={t('pages.server.schedules.files.addExtension', { extension })}>
          <ActionIcon
            size='sm'
            variant='subtle'
            color='gray'
            className='opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100'
            aria-label={t('pages.server.schedules.files.addExtension', { extension })}
            data-add-extension
            tabIndex={-1}
            onClick={(event) => {
              event.currentTarget.closest('li')?.querySelector<HTMLElement>('[data-row]')?.focus();
              onAddPattern(extensionPattern);
            }}
          >
            <FontAwesomeIcon icon={faAsterisk} size='xs' />
          </ActionIcon>
        </Tooltip>
      )}
    </li>
  );
}
