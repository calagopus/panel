import {
  faAnglesDown,
  faAnglesUp,
  faArchive,
  faBan,
  faClone,
  faCopy,
  faFileDownload,
  faFolderOpen,
  faPen,
  faRotateLeft,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { basename, join } from 'pathe';
import { memo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { httpErrorToHuman } from '@/api/axios.ts';
import copyFiles from '@/api/server/files/copyFiles.ts';
import downloadFiles from '@/api/server/files/downloadFiles.ts';
import renameFiles from '@/api/server/files/renameFiles.ts';
import ActionBar from '@/elements/ActionBar.tsx';
import Button from '@/elements/buttons/Button.tsx';
import { ServerCan } from '@/elements/Can.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { isTrashEnabled } from '@/lib/domain/server.ts';
import { generateCopyName } from '@/lib/files/files.ts';
import { isInsideTrashPayload } from '@/lib/files/virtualRoot.ts';
import { useFileSelectionQuickActions } from '@/pages/server/files/hooks/useFileSelectionQuickActions.tsx';
import { downloadFilesWithToast } from '@/pages/server/files/list/downloadFilesWithToast.ts';
import { canMoveFilesToDirectory } from '@/pages/server/files/list/fileMove.ts';
import { hasNonMountGateway, withoutMountGateways } from '@/pages/server/files/list/mountGateway.ts';
import FileCopyConflictModal, {
  ConflictResolutions,
  FileConflict,
} from '@/pages/server/files/modals/FileCopyConflictModal.tsx';
import { trashItemTargets } from '@/pages/server/files/trash/entry/trashItems.ts';
import { useTrashItemRestore } from '@/pages/server/files/trash/entry/useTrashItemRestore.ts';
import { useKeyboardShortcuts } from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useFileManager, useFileManagerApi } from '@/providers/contexts/fileManagerContext.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

function FileActionBar() {
  const { t, tItem } = useTranslations();
  const { addToast, addPendingToast } = useToast();
  const server = useServerStore((state) => state.server);
  const store = useFileManagerApi();
  const {
    actingMode,
    actingFiles,
    selectedFilesCount,
    hasDeletableSelection,
    actingFilesSource,
    browsingDirectory,
    browsingWritableDirectory,
    browsingPrimaryFilesystem,
    doActFiles,
    doSelectFiles,
    clearActingFiles,
    doOpenModal,
    invalidateFilemanager,
    alwaysOverwrite,
  } = useFileManager(
    useShallow((state) => ({
      actingMode: state.actingMode,
      actingFiles: state.actingFiles,
      selectedFilesCount: state.selectedFiles.size,
      hasDeletableSelection: hasNonMountGateway(state.selectedFiles.values(), state.browsingPrimaryFilesystem),
      actingFilesSource: state.actingFilesSource,
      browsingDirectory: state.browsingDirectory,
      browsingWritableDirectory: state.browsingWritableDirectory,
      browsingPrimaryFilesystem: state.browsingPrimaryFilesystem,
      doActFiles: state.doActFiles,
      doSelectFiles: state.doSelectFiles,
      clearActingFiles: state.clearActingFiles,
      doOpenModal: state.doOpenModal,
      invalidateFilemanager: state.invalidateFilemanager,
      alwaysOverwrite: state.alwaysOverwrite,
    })),
  );

  const canCreate = useServerCan('files.create');
  const canUpdate = useServerCan('files.update');
  const canDelete = useServerCan('files.delete');
  const trashEnabled = isTrashEnabled(server, browsingPrimaryFilesystem);
  const trashRestore = useTrashItemRestore();

  const [loading, setLoading] = useState(false);
  const [conflicts, setConflicts] = useState<FileConflict[] | null>(null);
  const [conflictLoading, setConflictLoading] = useState(false);

  const actingFilesItemKey = actingFiles.values().every((f) => f.directory) ? 'directory' : 'file';

  const doCopy = () => {
    setLoading(true);

    const names = new Set<string>();
    const files = actingFiles.values().map((f) => {
      const originalName = basename(f.name);
      let name = originalName;
      while (names.has(name)) name = generateCopyName(name);
      names.add(name);

      return {
        from: join(actingFilesSource!, f.name),
        to: join(browsingDirectory, name),
        source: f,
        overwrite: alwaysOverwrite && name === originalName,
      };
    });

    Promise.all(
      [true, false]
        .map((overwrite) => ({ overwrite, batch: files.filter((f) => f.overwrite === overwrite) }))
        .filter(({ batch }) => batch.length > 0)
        .map(({ overwrite, batch }) =>
          copyFiles({
            uuid: server.uuid,
            root: '/',
            files: batch.map(({ from, to }) => ({ from, to })),
            overwrite,
          }),
        ),
    )
      .then((results) => {
        const skipped = results.flatMap((result) => result.skipped);
        clearActingFiles();

        if (skipped.length === 0) {
          addToast(t('pages.server.files.toast.copyingStarted', { files: tItem('file', files.length) }), 'success');
          return;
        }

        setConflicts(
          skipped
            .map((destination) => {
              const match = files.find((f) => f.to === destination.name);
              if (!match) return null;

              return { from: match.from, to: match.to, source: match.source, destination };
            })
            .filter((c): c is FileConflict => c !== null),
        );
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  const doResolveConflicts = ({ overwrite, rename }: ConflictResolutions) => {
    setConflictLoading(true);

    Promise.all([
      overwrite.length > 0
        ? copyFiles({ uuid: server.uuid, root: '/', files: overwrite, overwrite: true })
        : Promise.resolve(),
      rename.length > 0 ? copyFiles({ uuid: server.uuid, root: '/', files: rename }) : Promise.resolve(),
    ])
      .then(([, renamed]) => {
        const renameConflicts = (renamed?.skipped ?? []).flatMap((destination): FileConflict[] => {
          const match = rename.find((entry) => entry.to === destination.name);
          const source = conflicts?.find((c) => c.from === match?.from)?.source;
          if (!match || !source) return [];

          return [{ from: match.from, to: match.to, source, destination }];
        });

        const copied = overwrite.length + rename.length - renameConflicts.length;
        if (copied > 0) {
          addToast(t('pages.server.files.toast.copyingStarted', { files: tItem('file', copied) }), 'success');
        }
        setConflicts(renameConflicts.length > 0 ? renameConflicts : null);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setConflictLoading(false));
  };

  const doMove = () => {
    setLoading(true);

    renameFiles({
      uuid: server.uuid,
      root: '/',
      files: actingFiles.values().map((f) => ({
        from: join(actingFilesSource!, f.name),
        to: join(browsingDirectory, basename(f.name)),
      })),
    })
      .then(({ renamed }) => {
        if (renamed < 1) {
          addToast(t('pages.server.files.toast.filesCouldNotBeMoved', {}), 'error');
          return;
        }

        addToast(t('pages.server.files.toast.filesMoved', { files: tItem('file', renamed) }), 'success');
        clearActingFiles();
        invalidateFilemanager();
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  const doDownload = () => {
    const { selectedFiles } = store.getState();
    setLoading(true);

    downloadFilesWithToast(
      downloadFiles(
        server.uuid,
        browsingDirectory,
        selectedFiles.keys(),
        selectedFiles.size === 1 ? selectedFiles.values()[0].directory : false,
        'zip',
      ),
      { addToast, addPendingToast, t },
    ).finally(() => setLoading(false));
  };

  useFileSelectionQuickActions({ doCopy, doMove, doDownload, loading });

  useKeyboardShortcuts({
    shortcuts: [
      {
        id: 'files.deselectAll',
        callback: () => {
          clearActingFiles();
          doSelectFiles([]);
        },
      },
      {
        id: 'files.cut',
        callback: () => {
          if (canUpdate && actingFiles.size === 0 && selectedFilesCount > 0 && browsingWritableDirectory) {
            doActFiles('move', store.getState().selectedFiles.values());
            doSelectFiles([]);
          }
        },
      },
      {
        id: 'files.copy',
        callback: () => {
          if (canCreate && actingFiles.size === 0 && selectedFilesCount > 0) {
            doActFiles('copy', store.getState().selectedFiles.values());
            doSelectFiles([]);
          }
        },
      },
      {
        id: 'files.paste',
        callback: () => {
          if (
            actingFiles.size > 0 &&
            !loading &&
            browsingWritableDirectory &&
            (actingMode === 'copy' ? canCreate : canUpdate) &&
            (actingMode === 'copy' ||
              canMoveFilesToDirectory(actingFiles.values(), actingFilesSource, browsingDirectory))
          ) {
            if (actingMode === 'copy') {
              doCopy();
            } else {
              doMove();
            }
          }
        },
      },
      {
        id: 'files.delete',
        callback: () => {
          if (canDelete && actingFiles.size === 0 && hasDeletableSelection && browsingWritableDirectory) {
            doOpenModal(
              'delete',
              withoutMountGateways(store.getState().selectedFiles.values(), browsingPrimaryFilesystem),
            );
          }
        },
      },
    ],
    deps: [
      actingMode,
      actingFiles,
      actingFilesSource,
      selectedFilesCount,
      loading,
      browsingWritableDirectory,
      browsingDirectory,
      canCreate,
      canUpdate,
      canDelete,
      browsingPrimaryFilesystem,
      hasDeletableSelection,
    ],
  });

  return (
    <>
      <FileCopyConflictModal
        opened={conflicts !== null}
        onClose={() => setConflicts(null)}
        conflicts={conflicts ?? []}
        loading={conflictLoading}
        onResolve={doResolveConflicts}
      />

      <ActionBar opened={actingFiles.size > 0 || selectedFilesCount > 0}>
        <ExtensionSlot
          components={window.extensionContext.extensionRegistry.pages.server.files.fileActionBar.prependedComponents}
          name='files-actionBar-prepended'
        />

        {actingFiles.size > 0 ? (
          <>
            {actingMode === 'copy' ? (
              <ServerCan action='files.create'>
                <Tooltip
                  label={t('pages.server.files.actionBar.copyHere', {
                    files: tItem(actingFilesItemKey, actingFiles.size),
                  })}
                >
                  <Button onClick={doCopy} loading={loading} disabled={!browsingWritableDirectory}>
                    <FontAwesomeIcon icon={faAnglesDown} />
                  </Button>
                </Tooltip>
              </ServerCan>
            ) : (
              <ServerCan action='files.update'>
                <Tooltip
                  label={t('pages.server.files.actionBar.moveHere', {
                    files: tItem(actingFilesItemKey, actingFiles.size),
                  })}
                >
                  <Button
                    onClick={doMove}
                    loading={loading}
                    disabled={
                      !browsingWritableDirectory ||
                      !canMoveFilesToDirectory(actingFiles.values(), actingFilesSource, browsingDirectory)
                    }
                  >
                    <FontAwesomeIcon icon={faAnglesDown} />
                  </Button>
                </Tooltip>
              </ServerCan>
            )}
            <Tooltip label={t('common.button.cancel', {})}>
              <Button variant='default' onClick={clearActingFiles}>
                <FontAwesomeIcon icon={faBan} />
              </Button>
            </Tooltip>
          </>
        ) : (
          <>
            {trashRestore.available && isInsideTrashPayload(browsingDirectory) && (
              <>
                <ServerCan action='files.delete'>
                  <Tooltip label={t('common.button.restore', {})}>
                    <Button
                      onClick={() =>
                        trashRestore.restore(
                          trashItemTargets(browsingDirectory, store.getState().selectedFiles.values()),
                        )
                      }
                      loading={trashRestore.restoring}
                    >
                      <FontAwesomeIcon icon={faRotateLeft} />
                    </Button>
                  </Tooltip>
                </ServerCan>
                <ServerCan action='files.delete'>
                  <Tooltip label={t('pages.server.files.button.restoreTo', {})}>
                    <Button onClick={() => doOpenModal('trashRestoreTo', store.getState().selectedFiles.values())}>
                      <FontAwesomeIcon icon={faFolderOpen} />
                    </Button>
                  </Tooltip>
                </ServerCan>
              </>
            )}
            <ServerCan action='files.read-content'>
              <Tooltip label={t('common.button.download', {})}>
                <Button onClick={doDownload} loading={loading}>
                  <FontAwesomeIcon icon={faFileDownload} />
                </Button>
              </Tooltip>
            </ServerCan>
            <ServerCan action='files.read-content'>
              <Tooltip label={t('pages.server.files.button.remoteCopy', {})}>
                <Button onClick={() => doOpenModal('copy-remote', store.getState().selectedFiles.values())}>
                  <FontAwesomeIcon icon={faClone} />
                </Button>
              </Tooltip>
            </ServerCan>
            <ServerCan action='files.create'>
              <Tooltip label={t('pages.server.files.button.copy', {})}>
                <Button
                  onClick={() => {
                    doActFiles('copy', store.getState().selectedFiles.values());
                    doSelectFiles([]);
                  }}
                >
                  <FontAwesomeIcon icon={faCopy} />
                </Button>
              </Tooltip>
            </ServerCan>
            {browsingWritableDirectory && (
              <>
                <ServerCan action='files.archive'>
                  <Tooltip label={t('pages.server.files.button.archive', {})}>
                    <Button onClick={() => doOpenModal('archive', store.getState().selectedFiles.values())}>
                      <FontAwesomeIcon icon={faArchive} />
                    </Button>
                  </Tooltip>
                </ServerCan>
                <ServerCan action='files.update'>
                  <Tooltip label={t('pages.server.files.button.rename', {})}>
                    <Button onClick={() => doOpenModal('mass-rename', store.getState().selectedFiles.values())}>
                      <FontAwesomeIcon icon={faPen} />
                    </Button>
                  </Tooltip>
                </ServerCan>
                <ServerCan action='files.update'>
                  <Tooltip label={t('common.button.move', {})}>
                    <Button
                      onClick={() => {
                        doActFiles('move', store.getState().selectedFiles.values());
                        doSelectFiles([]);
                      }}
                    >
                      <FontAwesomeIcon icon={faAnglesUp} />
                    </Button>
                  </Tooltip>
                </ServerCan>
                {hasDeletableSelection && (
                  <ServerCan action='files.delete'>
                    <Tooltip
                      label={t(trashEnabled ? 'pages.server.files.button.moveToTrash' : 'common.button.delete', {})}
                    >
                      <Button
                        color={trashEnabled ? 'blue' : 'red'}
                        onClick={() =>
                          doOpenModal(
                            'delete',
                            withoutMountGateways(store.getState().selectedFiles.values(), browsingPrimaryFilesystem),
                          )
                        }
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </Button>
                    </Tooltip>
                  </ServerCan>
                )}
              </>
            )}
          </>
        )}

        <ExtensionSlot
          components={window.extensionContext.extensionRegistry.pages.server.files.fileActionBar.appendedComponents}
          name='files-actionBar-appended'
        />
      </ActionBar>
    </>
  );
}

export default memo(FileActionBar);
