import {
  faAsterisk,
  faChevronDown,
  faChevronRight,
  faFile,
  faFolder,
  faFont,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { EntryStatus } from './useFileMatches.ts';
import { FileEntry, FileMatch, hasSpecialCharacters } from '../lib/wildcards.ts';

const MAX_SHOWN_MATCHES = 100;

export function useMatchSummary() {
  const { t, tItem } = useTranslations();

  return (matches: FileMatch[], truncated: boolean) => {
    const directories = matches.filter((match) => match.directory).length;
    const files = matches.length - directories;

    const summary =
      files > 0 && directories > 0
        ? t('pages.server.schedules.files.matches', {
            files: tItem('file', files),
            directories: tItem('directory', directories),
          })
        : directories > 0
          ? tItem('directory', directories)
          : tItem('file', files);

    return truncated ? t('pages.server.schedules.files.matchesAtLeast', { matches: summary }) : summary;
  };
}

export function StatusText({ kind, status }: { kind: FileEntry['kind']; status: EntryStatus }) {
  const { t } = useTranslations();
  const summarize = useMatchSummary();

  switch (status.state) {
    case 'unknown':
      return null;
    case 'checking':
      return <Spinner size={12} />;
    case 'failed':
      return (
        <Text size='xs' c='dimmed'>
          {t('pages.server.schedules.files.checkFailed', {})}
        </Text>
      );
    case 'invalid':
      return (
        <Text size='xs' c='red'>
          {t('pages.server.schedules.files.invalid', {})}
        </Text>
      );
    case 'checked':
      if (status.matches.length === 0 && !status.truncated) {
        return (
          <Text size='xs' c='yellow'>
            {kind === 'name'
              ? t('pages.server.schedules.files.notFound', {})
              : t('pages.server.schedules.files.noMatches', {})}
          </Text>
        );
      }

      return kind === 'pattern' ? (
        <Text size='xs' c='dimmed'>
          {summarize(status.matches, status.truncated)}
        </Text>
      ) : null;
  }
}

export function MatchList({ matches }: { matches: FileMatch[] }) {
  const { t } = useTranslations();

  return (
    <ul className='max-h-40 overflow-y-auto pl-8 pr-3 pb-2 flex flex-col gap-1'>
      {matches.slice(0, MAX_SHOWN_MATCHES).map(({ path, directory }) => (
        <li key={path} className='flex items-center gap-2 text-xs min-w-0'>
          <FontAwesomeIcon
            icon={directory ? faFolder : faFile}
            size='sm'
            className='shrink-0 text-(--mantine-color-dimmed)'
          />
          <span className='truncate' title={path}>
            {path}
          </span>
        </li>
      ))}
      {matches.length > MAX_SHOWN_MATCHES && (
        <li className='text-xs text-(--mantine-color-dimmed)'>
          {t('pages.server.schedules.files.more', { count: matches.length - MAX_SHOWN_MATCHES })}
        </li>
      )}
    </ul>
  );
}

interface FileEntryRowProps {
  entry: FileEntry;
  status: EntryStatus;
  onSwitchKind: () => void;
  onRemove: () => void;
}

export default function FileEntryRow({ entry, status, onSwitchKind, onRemove }: FileEntryRowProps) {
  const { t } = useTranslations();
  const [opened, setOpened] = useState(true);

  const isPattern = entry.kind === 'pattern';
  const matches = status.state === 'checked' ? status.matches : [];
  const expandable = isPattern && matches.length > 0;

  const toggleLabel = opened
    ? t('pages.server.schedules.files.hideMatches', {})
    : t('pages.server.schedules.files.showMatches', {});
  const switchLabel = isPattern
    ? t('pages.server.schedules.files.useExactName', {})
    : t('pages.server.schedules.files.usePattern', {});

  return (
    <li className='border-b border-(--mantine-color-default-border) last:border-b-0'>
      <div className='flex items-center gap-2 pl-3 pr-1.5 min-h-9'>
        {isPattern ? (
          <Tooltip
            multiline
            maw={320}
            innerClassName='shrink-0 cursor-help'
            label={t('pages.server.schedules.files.patternExplanation', {})}
          >
            <FontAwesomeIcon icon={faAsterisk} size='sm' className='text-(--mantine-primary-color-filled)' />
          </Tooltip>
        ) : (
          <FontAwesomeIcon
            icon={matches[0]?.directory ? faFolder : faFile}
            size='sm'
            className='shrink-0 text-(--mantine-color-dimmed)'
          />
        )}
        <div className='flex flex-1 min-w-0 flex-wrap items-center gap-x-2 py-1'>
          {isPattern ? (
            <Tooltip multiline maw={320} label={t('pages.server.schedules.files.patternExplanation', {})}>
              <span className='font-mono text-sm break-all cursor-help'>{entry.value}</span>
            </Tooltip>
          ) : (
            <span className='font-mono text-sm break-all'>{entry.value}</span>
          )}
          <StatusText kind={entry.kind} status={status} />
        </div>
        {expandable && (
          <ActionIcon
            size='sm'
            variant='subtle'
            color='gray'
            aria-label={toggleLabel}
            aria-expanded={opened}
            onClick={() => setOpened(!opened)}
          >
            <FontAwesomeIcon icon={opened ? faChevronDown : faChevronRight} size='xs' />
          </ActionIcon>
        )}
        {hasSpecialCharacters(entry.value) && (
          <Tooltip label={switchLabel}>
            <ActionIcon size='sm' variant='subtle' color='gray' aria-label={switchLabel} onClick={onSwitchKind}>
              <FontAwesomeIcon icon={isPattern ? faFont : faAsterisk} size='xs' />
            </ActionIcon>
          </Tooltip>
        )}
        <ActionIcon
          size='sm'
          variant='subtle'
          color='red'
          aria-label={`${t('common.button.remove', {})}: ${entry.value}`}
          onClick={onRemove}
        >
          <FontAwesomeIcon icon={faTrash} size='xs' />
        </ActionIcon>
      </div>
      {expandable && opened && <MatchList matches={matches} />}
    </li>
  );
}
