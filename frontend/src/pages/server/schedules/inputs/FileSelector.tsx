import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Input } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useMemo, useState } from 'react';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { DynamicValue } from '../types.ts';
import {
  FileEntry,
  FileMatch,
  normalizePath,
  parsePattern,
  parseTyped,
  readEntries,
  removeNested,
  writeEntries,
} from '../lib/wildcards.ts';
import FileBrowser from './FileBrowser.tsx';
import FileEntryRow, { MatchList, StatusText, useMatchSummary } from './FileEntryRow.tsx';
import useFileMatches from './useFileMatches.ts';

const entryId = ({ kind, value }: FileEntry) => `${kind}:${value}`;

interface FileSelectorProps {
  label: string;
  root: DynamicValue;
  files: string[];
  wildcards: boolean;
  exclude?: DynamicValue;
  error?: string;
  onChange: (selection: { files: string[]; wildcards: boolean }) => void;
}

export default function FileSelector({ label, root, files, wildcards, exclude, error, onChange }: FileSelectorProps) {
  const { t } = useTranslations();
  const serverUuid = useServerStore((state) => state.server.uuid);
  const canRead = useServerCan('files.read');
  const summarize = useMatchSummary();

  const [draft, setDraft] = useState('');
  const [settledDraft] = useDebouncedValue(draft.trim(), 400);

  const rootText = typeof root === 'string' ? `/${normalizePath(root)}` : null;
  const [settledRoot] = useDebouncedValue(rootText, 400);
  const folder = canRead ? settledRoot : null;

  const entries = useMemo(() => readEntries(files, wildcards), [files, wildcards]);
  const context = {
    serverUuid,
    root: folder,
    exclude: typeof exclude === 'string' ? normalizePath(exclude) : undefined,
  };
  const statuses = useFileMatches({ ...context, entries });

  const draftEntry = draft.trim() && settledDraft === draft.trim() ? parseTyped(settledDraft) : null;
  const [draftStatus] = useFileMatches({ ...context, entries: draftEntry ? [draftEntry] : [] });

  const picked = new Set(entries.filter(({ kind }) => kind === 'name').map(({ value }) => normalizePath(value)));
  const patterns = new Set(entries.filter(({ kind }) => kind === 'pattern').map(({ value }) => value));

  const matched = new Map<string, string>();
  const everything: FileMatch[] = [];
  for (const [index, status] of statuses.entries()) {
    if (status.state !== 'checked') continue;

    everything.push(...status.matches);
    if (entries[index].kind === 'name') continue;
    for (const { path } of status.matches) if (!matched.has(path)) matched.set(path, entries[index].value);
  }

  const total = removeNested(everything);
  const settled = entries.length > 0 && statuses.every((status) => status.state === 'checked');
  const truncated = statuses.some((status) => status.state === 'checked' && status.truncated);

  const update = (next: FileEntry[]) =>
    onChange(writeEntries([...new Map(next.map((entry) => [entryId(entry), entry])).values()]));

  const toggle = (path: string, selected: boolean) => {
    const others = entries.filter(({ kind, value }) => {
      const name = normalizePath(value);
      return kind === 'pattern' || (name !== path && !(selected && name.startsWith(`${path}/`)));
    });
    update(selected ? [...others, { kind: 'name', value: path }] : others);
  };

  const addDraft = () => {
    const text = draft.trim();
    if (!text) return;

    const entry = parseTyped(text);
    if (entry.kind === 'pattern' ? !parsePattern(text) : !normalizePath(entry.value)) return;

    update([...entries, entry.kind === 'name' ? { ...entry, value: normalizePath(entry.value) } : entry]);
    setDraft('');
  };

  return (
    <Input.Wrapper
      label={label}
      description={t('pages.server.schedules.files.addHint', {})}
      error={error}
      withAsterisk
      labelElement='div'
    >
      <div className='flex flex-col gap-2 my-1.5'>
        <div>
          <TextInput
            aria-label={t('pages.server.schedules.files.add', {})}
            placeholder={t('pages.server.schedules.files.add', {})}
            spellCheck={false}
            autoCapitalize='off'
            autoCorrect='off'
            value={draft}
            onChange={(e) => setDraft(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
            rightSection={
              <ActionIcon
                size='sm'
                variant='subtle'
                disabled={!draft.trim()}
                aria-label={t('pages.server.schedules.files.addButton', {})}
                onClick={addDraft}
              >
                <FontAwesomeIcon icon={faPlus} />
              </ActionIcon>
            }
          />
          {draftEntry && draftStatus && (
            <div className='pt-2' aria-live='polite'>
              <div className='pl-3 pb-1'>
                <StatusText kind={draftEntry.kind} status={draftStatus} />
              </div>
              {draftStatus.state === 'checked' && draftStatus.matches.length > 0 && (
                <MatchList matches={draftStatus.matches} />
              )}
            </div>
          )}
        </div>

        {rootText === null || !canRead ? (
          <Text size='sm' c='dimmed'>
            {rootText === null
              ? t('pages.server.schedules.files.variableRoot', {})
              : t('pages.server.schedules.files.noPermission', {})}
          </Text>
        ) : (
          folder !== null && (
            <FileBrowser
              key={folder}
              serverUuid={serverUuid}
              root={folder}
              picked={picked}
              matched={matched}
              patterns={patterns}
              onToggle={toggle}
              onAddPattern={(value) => update([...entries, { kind: 'pattern', value }])}
            />
          )
        )}

        {entries.length === 0 ? (
          <Text size='sm' c='dimmed'>
            {t('pages.server.schedules.files.empty', {})}
          </Text>
        ) : (
          <>
            <ul className='border border-(--mantine-color-default-border) rounded-md overflow-hidden'>
              {entries.map((entry, index) => (
                <FileEntryRow
                  key={entryId(entry)}
                  entry={entry}
                  status={statuses[index]}
                  onSwitchKind={() =>
                    update(
                      entries.map((other, i) =>
                        i === index ? { ...other, kind: other.kind === 'name' ? 'pattern' : 'name' } : other,
                      ),
                    )
                  }
                  onRemove={() => update(entries.filter((_, i) => i !== index))}
                />
              ))}
            </ul>
            <div>
              {settled && (
                <Text size='sm'>
                  {t('pages.server.schedules.files.total', { matches: summarize(total, truncated) })}
                </Text>
              )}
              <Text size='xs' c='dimmed'>
                {t('pages.server.schedules.files.totalNote', {})}
              </Text>
            </div>
          </>
        )}
      </div>
    </Input.Wrapper>
  );
}
