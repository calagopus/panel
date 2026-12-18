import { faFileCirclePlus, faFolderPlus, faLink } from '@fortawesome/free-solid-svg-icons';
import { basename, dirname, resolve } from 'pathe';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { httpErrorToHuman } from '@/api/axios.ts';
import loadDirectory from '@/api/server/files/loadDirectory.ts';
import searchFiles from '@/api/server/files/searchFiles.ts';
import Card from '@/elements/data-display/Card.tsx';
import ContextMenu from '@/elements/overlays/ContextMenu.tsx';
import { useDraggedFileMove } from '@/pages/server/files/hooks/useDraggedFileMove.ts';
import { useDuplicateFile } from '@/pages/server/files/hooks/useDuplicateFile.ts';
import { getFilesFromDataTransfer } from '@/pages/server/files/hooks/useFileDragAndDrop.ts';
import FileMassContextMenu from '@/pages/server/files/list/FileMassContextMenu.tsx';
import {
  appendDirectoryRows,
  appendSearchRows,
  collapseNestedTreeItems,
  DirectoryEntry,
  DirectoryState,
  EMPTY_DIRECTORY_STATE,
  escapeFileTreeSearch,
  FileTreeProps,
  FileTreeRow as FileTreeRowData,
  getFileTreeDirectoryChain,
  groupTreeItems,
  identifyTreeItem,
  isExternalFileDrag,
  ROOT_DIRECTORY,
  resolveDirectoryCapabilities,
  TREE_ROW_HEIGHT,
  TreeDirectoryCapabilities,
  TreeSelectionItem,
} from '@/pages/server/files/tree/fileTreeData.ts';
import { setFileTreeEditorDragData } from '@/pages/server/files/tree/fileTreeEditor.ts';
import FileTreeToolbar from '@/pages/server/files/tree/FileTreeToolbar.tsx';
import FileTreeVirtualList from '@/pages/server/files/tree/FileTreeVirtualList.tsx';
import {
  isInputFocused,
  matchesActiveShortcut,
  useKeyboardShortcuts,
  isActiveWindow,
} from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import { useSelectionArea } from '@/plugins/selection/useSelectionArea.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import useWebsocketEvent, { SocketEvent } from '@/plugins/websocket/useWebsocketEvent.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useFileManagerApi, useFileManagerStore } from '@/stores/fileManager.ts';
import { useServerStore } from '@/stores/server.ts';
import { fileManagerUndoScope, runLastUndoEntry } from '@/stores/undoHistory.ts';

const ENTER_HANDLING_SELECTOR =
  '[data-file-manager-tree-row], a, button, input, select, textarea, [role="button"], [role="tab"], [role="menuitem"], [role="dialog"]';

const DROP_TARGET_CLASSES = ['file-tree-drop-target', 'file-tree-drop-target-span', 'file-tree-root-drop-target'];

function FileTree({
  onOpenFile,
  onCreateFile,
  activePath,
  initialDirectory,
  collapsed,
  onToggleCollapsed,
  revealRequest,
}: FileTreeProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const duplicateFile = useDuplicateFile();
  const [, setSearchParams] = useSearchParams();
  const server = useServerStore((state) => state.server);
  const canCreateFiles = useServerCan('files.create');
  const canUpdateFiles = useServerCan('files.update');
  const store = useFileManagerApi();
  const preferPhysicalSize = useFileManagerStore((state) => state.preferPhysicalSize);
  const modalSearchInfo = useFileManagerStore((state) => state.searchInfo);
  const modalSearchEntries = useFileManagerStore((state) => (state.searchInfo ? state.browsingEntries : null));
  const treeRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const typeAheadBuffer = useRef('');
  const typeAheadTimeout = useRef<ReturnType<typeof setTimeout>>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const scrollToRowRef = useRef<((index: number) => void) | null>(null);
  const activeServerRef = useRef(server.uuid);
  const loadingDirectoriesRef = useRef(new Set<string>());
  const pendingDirectoryLoadsRef = useRef(new Map<string, number>());
  const directoriesRef = useRef<Record<string, DirectoryState>>({});
  const expandedDirectoriesRef = useRef(new Set<string>());
  const selectedPathsRef = useRef(new Set<string>());
  const syncingStoreSelectionRef = useRef(false);
  const itemsByPathRef = useRef(new Map<string, TreeSelectionItem>());
  const highlightedDropTargetRef = useRef<{ element: HTMLElement; target: string; elements: HTMLElement[] } | null>(
    null,
  );
  const clearDropTargetTimerRef = useRef<number | null>(null);
  const searchRequestRef = useRef(0);
  const reloadTreeRef = useRef<() => void>(() => undefined);
  const onOpenFileRef = useRef(onOpenFile);
  const onCreateFileRef = useRef(onCreateFile);
  const [directories, setDirectories] = useState<Record<string, DirectoryState>>({});
  const [expandedDirectories, setExpandedDirectories] = useState(() => new Set<string>());
  const [selectedPaths, setSelectedPaths] = useState(() => new Set<string>());
  const [draggedPaths, setDraggedPaths] = useState(() => new Set<string>());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DirectoryEntry[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchRevision, setSearchRevision] = useState(0);
  const { moving, canMoveToDirectory, getDropHandlers } = useDraggedFileMove({ trackDropTarget: false });
  const movingRef = useRef(moving);

  const setHorizontalDragScrollLocked = useCallback((locked: boolean) => {
    if (locked) viewportRef.current?.style.setProperty('overflow-x', 'hidden');
    else viewportRef.current?.style.removeProperty('overflow-x');
  }, []);

  useEffect(() => {
    directoriesRef.current = directories;
    expandedDirectoriesRef.current = expandedDirectories;
    selectedPathsRef.current = selectedPaths;
    movingRef.current = moving;
    onOpenFileRef.current = onOpenFile;
    onCreateFileRef.current = onCreateFile;
  }, [directories, expandedDirectories, selectedPaths, moving, onOpenFile, onCreateFile]);

  const clearDropTarget = useCallback(() => {
    if (clearDropTargetTimerRef.current !== null) {
      window.clearTimeout(clearDropTargetTimerRef.current);
      clearDropTargetTimerRef.current = null;
    }

    for (const element of highlightedDropTargetRef.current?.elements ?? []) {
      element.classList.remove(...DROP_TARGET_CLASSES);
    }
    highlightedDropTargetRef.current = null;
    store.getState().setDraggingTarget(null);
    setHorizontalDragScrollLocked(false);
  }, [setHorizontalDragScrollLocked, store]);

  const highlightDropTarget = useCallback((target: string, element: HTMLElement) => {
    if (clearDropTargetTimerRef.current !== null) {
      window.clearTimeout(clearDropTargetTimerRef.current);
      clearDropTargetTimerRef.current = null;
    }

    const current = highlightedDropTargetRef.current;
    if (current?.target === target && current.element === element) return;

    const tree = treeRef.current;
    let elements = [element];
    if (tree && element !== tree) {
      const span = Array.from(tree.querySelectorAll<HTMLElement>('[data-file-manager-tree-row]')).filter((row) => {
        const path = row.dataset.fileTreePath;
        return path !== undefined && (path === target || path.startsWith(`${target}/`));
      });
      if (span.length > 0) elements = span;
    }

    const next = new Set(elements);
    for (const previous of current?.elements ?? []) {
      if (!next.has(previous)) previous.classList.remove(...DROP_TARGET_CLASSES);
    }
    for (const highlighted of elements) {
      if (highlighted === tree) highlighted.classList.add('file-tree-root-drop-target');
      else if (highlighted.dataset.fileTreePath === target) highlighted.classList.add('file-tree-drop-target');
      else highlighted.classList.add('file-tree-drop-target-span');
    }
    highlightedDropTargetRef.current = { element, target, elements };
  }, []);

  const scheduleDropTargetClear = useCallback(
    (delay = 60) => {
      if (clearDropTargetTimerRef.current !== null) window.clearTimeout(clearDropTargetTimerRef.current);
      clearDropTargetTimerRef.current = window.setTimeout(clearDropTarget, delay);
    },
    [clearDropTarget],
  );

  useEffect(() => {
    const clearWhenOutsideTree = (event: DragEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || !treeRef.current?.contains(target)) clearDropTarget();
    };
    const clearWhenHidden = () => {
      if (document.hidden) clearDropTarget();
    };

    document.addEventListener('dragover', clearWhenOutsideTree, true);
    document.addEventListener('drop', clearDropTarget, true);
    document.addEventListener('dragend', clearDropTarget, true);
    document.addEventListener('visibilitychange', clearWhenHidden);
    window.addEventListener('blur', clearDropTarget);

    return () => {
      document.removeEventListener('dragover', clearWhenOutsideTree, true);
      document.removeEventListener('drop', clearDropTarget, true);
      document.removeEventListener('dragend', clearDropTarget, true);
      document.removeEventListener('visibilitychange', clearWhenHidden);
      window.removeEventListener('blur', clearDropTarget);
      clearDropTarget();
    };
  }, [clearDropTarget]);

  const loadPage: (directory: string, page: number) => Promise<void> = useCallback(
    async (directory: string, page: number) => {
      const requestServerUuid = server.uuid;
      const loadingKey = `${requestServerUuid}:${directory}`;
      if (loadingDirectoriesRef.current.has(loadingKey)) {
        const pending = pendingDirectoryLoadsRef.current.get(loadingKey);
        pendingDirectoryLoadsRef.current.set(loadingKey, pending === undefined ? page : Math.min(pending, page));
        return;
      }

      const lastPage = page === 1 ? Math.max(1, directoriesRef.current[directory]?.page ?? 1) : page;
      loadingDirectoriesRef.current.add(loadingKey);
      setDirectories((current) => {
        const previous = current[directory] ?? EMPTY_DIRECTORY_STATE;

        return {
          ...current,
          [directory]: {
            ...previous,
            loading: true,
            error: null,
          },
        };
      });

      try {
        let response = await loadDirectory(requestServerUuid, directory, page, 'name_asc');
        const refreshedEntries = [...response.entries.data];
        const refreshedUploads = new Map(response.uploads.map((upload) => [upload.name, upload]));

        // Keep the displayed rows until every previously loaded page has been refreshed.
        for (let nextPage = page + 1; nextPage <= lastPage; nextPage++) {
          if (activeServerRef.current !== requestServerUuid) return;
          if (refreshedEntries.length >= response.entries.total) break;
          response = await loadDirectory(requestServerUuid, directory, nextPage, 'name_asc');
          refreshedEntries.push(...response.entries.data);
          for (const upload of response.uploads) refreshedUploads.set(upload.name, upload);
        }

        if (activeServerRef.current === requestServerUuid) {
          if (page === 1) {
            store.getState().setDirectoryStagingUploads(directory, Array.from(refreshedUploads.values()));
          }

          setDirectories((current) => {
            const existingEntries = page === 1 ? [] : (current[directory]?.entries ?? []);
            const entriesByName = new Map(existingEntries.map((entry) => [entry.name, entry]));
            for (const entry of refreshedEntries) entriesByName.set(entry.name, entry);

            return {
              ...current,
              [directory]: {
                entries: Array.from(entriesByName.values()),
                page: response.entries.page,
                total: response.entries.total,
                primary: response.isFilesystemPrimary,
                writable: response.isFilesystemWritable,
                fast: response.isFilesystemFast,
                loading: false,
                error: null,
              },
            };
          });
        }
      } catch (error) {
        if (activeServerRef.current === requestServerUuid) {
          const message = httpErrorToHuman(error);
          setDirectories((current) => ({
            ...current,
            [directory]: {
              ...(current[directory] ?? EMPTY_DIRECTORY_STATE),
              loading: false,
              error: message,
              failedPage: page,
            },
          }));
          addToast(message, 'error');
        }
      } finally {
        loadingDirectoriesRef.current.delete(loadingKey);

        const pendingPage = pendingDirectoryLoadsRef.current.get(loadingKey);
        if (pendingPage !== undefined) {
          pendingDirectoryLoadsRef.current.delete(loadingKey);
          if (activeServerRef.current === requestServerUuid) void loadPage(directory, pendingPage);
        }
      }
    },
    [server.uuid, addToast, store],
  );

  useEffect(() => {
    activeServerRef.current = server.uuid;
    loadingDirectoriesRef.current.clear();
    pendingDirectoryLoadsRef.current.clear();
    setDirectories({});
    setExpandedDirectories(new Set());
    selectedPathsRef.current = new Set();
    setSelectedPaths(new Set());
    setDraggedPaths(new Set());
    store.getState().clearDraggingFiles();
    syncingStoreSelectionRef.current = true;
    store.getState().doSelectFiles([]);
    syncingStoreSelectionRef.current = false;
    clearDropTarget();
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    setSearchLoading(false);
    setSearchError(null);
    void loadPage(ROOT_DIRECTORY, 1);
  }, [server.uuid, loadPage, clearDropTarget, store]);

  useEffect(() => {
    const paths = getFileTreeDirectoryChain(initialDirectory).slice(1);

    if (paths.length === 0) return;

    setExpandedDirectories((expanded) => {
      const next = new Set(expanded);
      for (const path of paths) next.add(path);
      return next.size === expanded.size ? expanded : next;
    });

    for (const path of paths) {
      if (!directoriesRef.current[path]) void loadPage(path, 1);
    }
  }, [initialDirectory, loadPage]);

  useEffect(() => store.getState().registerRefreshListener(() => reloadTreeRef.current()), [store]);
  useEffect(
    () =>
      store.getState().registerDirectoryRefreshListener((directories) => {
        for (const directory of directories) {
          if (directoriesRef.current[directory]) void loadPage(directory, 1);
        }
      }),
    [store, loadPage],
  );
  useEffect(
    () => () => {
      syncingStoreSelectionRef.current = true;
      store.getState().doSelectFiles([]);
      syncingStoreSelectionRef.current = false;
    },
    [store],
  );

  useEffect(
    () =>
      store.subscribe((state, previous) => {
        if (syncingStoreSelectionRef.current || state.selectedFiles === previous.selectedFiles) return;

        if (state.selectedFiles.size === 0 && selectedPathsRef.current.size > 0) {
          selectedPathsRef.current = new Set();
          setSelectedPaths(new Set());
        }
      }),
    [store],
  );

  useEffect(() => {
    const query = searchQuery.trim();
    const request = ++searchRequestRef.current;

    if (!searchOpen || !query) {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchError(null);
      return;
    }

    setSearchLoading(true);
    setSearchResults([]);
    setSearchError(null);

    const timeout = window.setTimeout(() => {
      searchFiles(server.uuid, {
        root: ROOT_DIRECTORY,
        pathFilter: { include: [`**/*${escapeFileTreeSearch(query)}*`], exclude: [], caseInsensitive: true },
        sizeFilter: null,
        contentFilter: null,
      })
        .then(({ entries }) => {
          if (searchRequestRef.current === request) setSearchResults(entries);
        })
        .catch((error) => {
          if (searchRequestRef.current === request) setSearchError(httpErrorToHuman(error));
        })
        .finally(() => {
          if (searchRequestRef.current === request) setSearchLoading(false);
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      if (searchRequestRef.current === request) searchRequestRef.current++;
    };
  }, [server.uuid, searchOpen, searchQuery, searchRevision]);

  const searching = searchOpen && searchQuery.trim().length > 0;
  const dragDisabled = searching || !!modalSearchInfo;

  const rows = useMemo(() => {
    if (searching) {
      if (searchError) return [];

      if (searchLoading && searchResults.length === 0) {
        return [{ type: 'loading', key: 'search:loading', depth: 0 } satisfies FileTreeRowData];
      }

      if (searchResults.length === 0) {
        return [{ type: 'searchEmpty', key: 'search:empty', depth: 0 } satisfies FileTreeRowData];
      }

      const result: FileTreeRowData[] = [];
      appendSearchRows(result, ROOT_DIRECTORY, searchResults, directories, expandedDirectories);
      return result;
    }

    if (modalSearchInfo && modalSearchEntries) {
      if (modalSearchEntries.data.length === 0) {
        return [{ type: 'searchEmpty', key: 'search:empty', depth: 0 } satisfies FileTreeRowData];
      }

      const result: FileTreeRowData[] = [];
      appendSearchRows(
        result,
        modalSearchInfo.root,
        modalSearchEntries.data,
        directories,
        expandedDirectories,
        modalSearchInfo.contentMatches,
      );

      return result;
    }

    const result: FileTreeRowData[] = [];
    appendDirectoryRows(result, ROOT_DIRECTORY, 0, directories, expandedDirectories);

    return result;
  }, [
    directories,
    expandedDirectories,
    searching,
    searchLoading,
    searchResults,
    searchError,
    modalSearchInfo,
    modalSearchEntries,
  ]);

  const { itemsByPath, visiblePaths, rowIndexByPath } = useMemo(() => {
    const items = new Map<string, TreeSelectionItem>();
    const rowIndices = new Map<string, number>();

    for (const [index, row] of rows.entries()) {
      if (row.type !== 'entry') continue;

      items.set(row.path, {
        path: row.path,
        parent: row.parent,
        entry: row.entry,
        expandable: row.expandable,
      });
      rowIndices.set(row.path, index);
    }

    return { itemsByPath: items, visiblePaths: Array.from(items.keys()), rowIndexByPath: rowIndices };
  }, [rows]);
  const scrollToPath = (path: string) => {
    const index = rowIndexByPath.get(path);
    if (index !== undefined) scrollToRowRef.current?.(index);
  };
  const selectedItems = useMemo(
    () =>
      Array.from(selectedPaths).flatMap((path): TreeSelectionItem[] => {
        const item = itemsByPath.get(path);
        return item ? [item] : [];
      }),
    [itemsByPath, selectedPaths],
  );
  const allVisibleItemsSelected = visiblePaths.length > 0 && visiblePaths.every((path) => selectedPaths.has(path));
  const someVisibleItemsSelected = visiblePaths.some((path) => selectedPaths.has(path));
  const isDirectoryWritable = (path: string, parent: string, virtual: boolean) =>
    directories[path]?.writable ?? (!virtual && (directories[parent]?.writable ?? false));
  const getDirectoryCapabilities = useCallback(
    (path: string): TreeDirectoryCapabilities => resolveDirectoryCapabilities(directoriesRef.current, path),
    [],
  );

  const getRenderedCapabilities = (path: string) => resolveDirectoryCapabilities(directories, path);

  const setSelectedItems = useCallback(
    (items: TreeSelectionItem[]) => {
      const paths = new Set(items.map((item) => item.path));
      selectedPathsRef.current = paths;
      setSelectedPaths(paths);

      syncingStoreSelectionRef.current = true;

      const fileManager = store.getState();
      const sourceDirectory = items[0]?.parent;
      if (!sourceDirectory || !items.every((item) => item.parent === sourceDirectory)) {
        fileManager.doSelectFiles([]);
      } else {
        fileManager.setBrowsingContext({ directory: sourceDirectory, ...getDirectoryCapabilities(sourceDirectory) });
        fileManager.doSelectFiles(items.map((item) => item.entry));
      }

      syncingStoreSelectionRef.current = false;
    },
    [getDirectoryCapabilities, store],
  );

  const clearSelectedItems = useCallback(() => setSelectedItems([]), [setSelectedItems]);

  const pendingRevealRef = useRef<{ path: string; parents: string[]; loaded: Map<string, number> } | null>(null);

  useEffect(() => {
    if (!revealRequest) return;
    const path = resolve(ROOT_DIRECTORY, revealRequest.path);
    const parents = getFileTreeDirectoryChain(dirname(path));
    pendingRevealRef.current = { path, parents, loaded: new Map() };
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    store.getState().setSearchInfo(null);
    setExpandedDirectories((current) => new Set([...current, ...parents.slice(1)]));
    return () => {
      pendingRevealRef.current = null;
    };
  }, [revealRequest, store]);

  useEffect(() => {
    const pending = pendingRevealRef.current;
    if (!pending || collapsed || searching || modalSearchInfo) return;

    for (const [index, parent] of pending.parents.entries()) {
      const state = directories[parent];
      if (state?.loading) return;
      const loadedCount = pending.loaded.get(parent);
      if (state?.error && loadedCount !== undefined) {
        pendingRevealRef.current = null;
        return;
      }
      if (!state || state.page === 0 || state.error) {
        pending.loaded.set(parent, state?.entries.length ?? 0);
        void loadPage(parent, 1);
        return;
      }
      const name = basename(pending.parents[index + 1] ?? pending.path);
      if (state.entries.some((entry) => entry.name === name)) continue;
      if (state.entries.length < state.total && state.entries.length !== loadedCount) {
        pending.loaded.set(parent, state.entries.length);
        void loadPage(parent, state.page + 1);
        return;
      }
      if (loadedCount === undefined) {
        pending.loaded.set(parent, state.entries.length);
        void loadPage(parent, 1);
        return;
      }
      pendingRevealRef.current = null;
      addToast(t('pages.server.files.tree.revealNotFound', { path: pending.path }), 'warning');
      return;
    }

    const index = rows.findIndex((row) => row.type === 'entry' && row.path === pending.path);
    const row = rows[index];
    const viewport = viewportRef.current;
    if (!viewport || row?.type !== 'entry') return;
    const reveal = () => {
      if (pendingRevealRef.current !== pending || viewport.clientHeight < TREE_ROW_HEIGHT || !scrollToRowRef.current)
        return;
      pendingRevealRef.current = null;
      setSelectedItems([row]);
      viewport.scrollLeft = 0;
      scrollToRowRef.current(index);
      observer.disconnect();
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(viewport);
    const frame = requestAnimationFrame(reveal);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [
    revealRequest,
    collapsed,
    searching,
    modalSearchInfo,
    directories,
    rows,
    loadPage,
    setSelectedItems,
    addToast,
    t,
  ]);

  const createTarget =
    selectedItems.length === 1
      ? selectedItems[0].entry.directory
        ? selectedItems[0].path
        : dirname(selectedItems[0].path)
      : ROOT_DIRECTORY;
  const createTargetWritable =
    selectedItems.length === 1 && selectedItems[0].entry.directory
      ? isDirectoryWritable(selectedItems[0].path, selectedItems[0].parent, selectedItems[0].entry.virtual)
      : (directories[createTarget]?.writable ?? false);
  useEffect(() => {
    if (!directories[createTarget]) void loadPage(createTarget, 1);
  }, [createTarget, directories, loadPage]);

  const treeLoading = Object.values(directories).some((directory) => directory.loading);
  const rowHeight = TREE_ROW_HEIGHT;
  const massSelectionDirectory =
    selectedItems.length > 1 && selectedItems.every((item) => item.parent === selectedItems[0].parent)
      ? selectedItems[0].parent
      : null;
  const massSelectionFiles = massSelectionDirectory ? selectedItems.map((item) => item.entry) : undefined;

  useEffect(() => {
    itemsByPathRef.current = itemsByPath;
  }, [itemsByPath]);

  const getSelectedItems = useCallback(
    () =>
      Array.from(selectedPathsRef.current).flatMap((path): TreeSelectionItem[] => {
        const item = itemsByPathRef.current.get(path);
        return item ? [item] : [];
      }),
    [],
  );

  const toggleAllVisibleItems = () => {
    const next = new Set(selectedPathsRef.current);

    if (allVisibleItemsSelected) {
      for (const path of visiblePaths) next.delete(path);
    } else {
      for (const path of visiblePaths) next.add(path);
    }

    setSelectedItems(
      Array.from(next).flatMap((path): TreeSelectionItem[] => {
        const item = itemsByPathRef.current.get(path);
        return item ? [item] : [];
      }),
    );
  };

  const prepareDirectoryTarget = useCallback(
    (target: string, writable: boolean) => {
      const fileManager = store.getState();
      syncingStoreSelectionRef.current = true;
      fileManager.setBrowsingContext({ directory: target, ...getDirectoryCapabilities(target), writable });
      syncingStoreSelectionRef.current = false;

      return fileManager;
    },
    [getDirectoryCapabilities, store],
  );

  const openCreateFileIn = useCallback(
    (target: string, writable: boolean) => {
      prepareDirectoryTarget(target, writable);
      onCreateFileRef.current(target, { ...getDirectoryCapabilities(target), writable });
    },
    [getDirectoryCapabilities, prepareDirectoryTarget],
  );

  const openCreateDirectoryIn = useCallback(
    (target: string, writable: boolean) => {
      prepareDirectoryTarget(target, writable);
      setSearchParams({ directory: target });
      store.getState().doOpenModal('nameDirectory');
    },
    [prepareDirectoryTarget, setSearchParams, store],
  );

  const prepareCreateTarget = () => prepareDirectoryTarget(createTarget, createTargetWritable);

  const openCreateFile = () => openCreateFileIn(createTarget, createTargetWritable);

  const openCreateDirectory = () => openCreateDirectoryIn(createTarget, createTargetWritable);

  const openCreateSymlink = () => {
    prepareCreateTarget();
    setSearchParams({ directory: createTarget });
    store.getState().doOpenModal('nameSymlink', []);
  };

  const openFileUpload = () => {
    prepareCreateTarget().fileInputRef.current?.click();
  };

  const openFolderUpload = () => {
    prepareCreateTarget().folderInputRef.current?.click();
  };

  const openUrlUpload = () => {
    prepareCreateTarget().doOpenModal('pullFile');
  };

  const openAnalysis = () => {
    prepareCreateTarget().doOpenModal('largestDirectories');
  };

  const reloadTree = () => {
    if (searching) {
      setSearchRevision((current) => current + 1);
      return;
    }

    if (store.getState().searchInfo) {
      store.getState().invalidateFilemanager(false);
      return;
    }

    const directoriesToReload = [ROOT_DIRECTORY, ...expandedDirectories].filter((path) => !!directories[path]);
    void Promise.all(directoriesToReload.map((path) => loadPage(path, 1)));
  };
  useEffect(() => {
    reloadTreeRef.current = reloadTree;
  }, [reloadTree]);

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    clearSelectedItems();
  };

  const openAdvancedSearch = () => {
    store.getState().setSearchModalQuery(searchQuery.trim());
    store.getState().doOpenModal('search');
  };

  useEffect(() => {
    if (modalSearchInfo) closeSearch();
  }, [modalSearchInfo]);

  const changeSearchQuery = (query: string) => {
    setSearchQuery(query);
    clearSelectedItems();
  };
  useWebsocketEvent(SocketEvent.OPERATION_COMPLETED, reloadTree);
  const { onSelectedStart, onSelected } = useSelectionArea({
    identify: identifyTreeItem,
    getSelected: getSelectedItems,
    setSelected: setSelectedItems,
  });

  const toggleDirectory = useCallback(
    (path: string) => {
      const expanding = !expandedDirectoriesRef.current.has(path);
      setExpandedDirectories((current) => {
        const next = new Set(current);
        if (expanding) next.add(path);
        else next.delete(path);
        return next;
      });

      if (expanding && !directoriesRef.current[path]) {
        void loadPage(path, 1);
      }
    },
    [loadPage],
  );

  const openItem = useCallback(
    (item: TreeSelectionItem) => {
      const parentCapabilities = getDirectoryCapabilities(item.parent);

      syncingStoreSelectionRef.current = true;
      store.getState().doSelectFiles([]);
      if (item.expandable) {
        store.getState().setBrowsingContext({ directory: item.path, ...getDirectoryCapabilities(item.path) });
      }
      syncingStoreSelectionRef.current = false;

      if (item.expandable) {
        toggleDirectory(item.path);
      } else {
        onOpenFileRef.current(item, parentCapabilities);
      }
    },
    [getDirectoryCapabilities, store, toggleDirectory],
  );

  const selectSingleItem = useCallback((item: TreeSelectionItem) => setSelectedItems([item]), [setSelectedItems]);

  const toggleItemSelection = useCallback(
    (item: TreeSelectionItem) => {
      const next = new Set(selectedPathsRef.current);
      if (next.has(item.path)) next.delete(item.path);
      else next.add(item.path);
      setSelectedItems(
        Array.from(next).flatMap((path): TreeSelectionItem[] => {
          const selected = itemsByPathRef.current.get(path);
          return selected ? [selected] : [];
        }),
      );
    },
    [setSelectedItems],
  );

  const moveSelection = (direction: -1 | 1) => {
    const selected = getSelectedItems();
    if (selected.length === 0 || visiblePaths.length === 0) return;

    const indexByPath = new Map(visiblePaths.map((path, index) => [path, index]));
    const selectedIndices = selected.map((item) => indexByPath.get(item.path) ?? -1).filter((index) => index !== -1);
    if (selectedIndices.length === 0) return;

    const targetIndices = selectedIndices.map(
      (index) => (index + direction + visiblePaths.length) % visiblePaths.length,
    );

    setSelectedItems(
      targetIndices.flatMap((index): TreeSelectionItem[] => {
        const item = itemsByPath.get(visiblePaths[index]);
        return item ? [item] : [];
      }),
    );
    scrollToPath(visiblePaths[direction === 1 ? Math.max(...targetIndices) : Math.min(...targetIndices)]);
  };

  useKeyboardShortcuts({
    shortcuts: [
      {
        id: 'files.selectAll',
        callback: () =>
          setSelectedItems(
            visiblePaths.flatMap((path): TreeSelectionItem[] => {
              const item = itemsByPath.get(path);
              return item ? [item] : [];
            }),
          ),
      },
      {
        id: 'files.search',
        callback: () => {
          if (collapsed) onToggleCollapsed();
          setSearchOpen(true);
        },
      },
      {
        id: 'files.moveUpSelection',
        callback: () => moveSelection(-1),
      },
      {
        id: 'files.moveDownSelection',
        callback: () => moveSelection(1),
      },
      {
        id: 'files.duplicate',
        callback: () => {
          const selected = getSelectedItems();
          if (!canCreateFiles || selected.length !== 1 || !getDirectoryCapabilities(selected[0].parent).writable) {
            return;
          }

          duplicateFile(selected[0].path);
        },
      },
      {
        id: 'files.rename',
        callback: () => {
          const selected = getSelectedItems();
          if (!canUpdateFiles || selected.length !== 1) return;

          const capabilities = getDirectoryCapabilities(selected[0].parent);
          if (!capabilities.writable) return;

          const fileManager = store.getState();
          fileManager.setBrowsingContext({ directory: selected[0].parent, ...capabilities });
          fileManager.doOpenModal('rename', [selected[0].entry]);
        },
      },
      {
        id: 'general.undo',
        callback: () => void runLastUndoEntry(fileManagerUndoScope(server.uuid)),
      },
      {
        key: 'Enter',
        preventDefault: false,
        callback: (event) => {
          if (collapsed || event.defaultPrevented) return;
          if (event.target instanceof Element && event.target.closest(ENTER_HANDLING_SELECTOR)) return;

          const selected = getSelectedItems();
          if (selected.length === 1 && store.getState().openModal === null) openItem(selected[0]);
        },
      },
    ],
    deps: [collapsed, canCreateFiles, canUpdateFiles, visiblePaths, itemsByPath, openItem],
  });

  const { id: windowId } = useCurrentWindow();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (collapsed || !isActiveWindow(windowId)) return;
      if (event.ctrlKey || event.metaKey || event.altKey || store.getState().openModal !== null) return;
      if (document.activeElement instanceof HTMLInputElement && event.key === ' ') return;
      if (isInputFocused()) return;
      if (event.key.length !== 1) return;
      if (matchesActiveShortcut(event)) return;

      event.preventDefault();

      if (typeAheadTimeout.current) clearTimeout(typeAheadTimeout.current);
      typeAheadBuffer.current += event.key.toLowerCase();

      for (const path of visiblePaths) {
        const item = itemsByPath.get(path);
        if (item?.entry.name.toLowerCase().startsWith(typeAheadBuffer.current)) {
          setSelectedItems([item]);
          scrollToPath(path);
          break;
        }
      }

      typeAheadTimeout.current = setTimeout(() => {
        typeAheadBuffer.current = '';
      }, 1000);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (typeAheadTimeout.current) clearTimeout(typeAheadTimeout.current);
    };
  }, [collapsed, store, visiblePaths, itemsByPath, rowIndexByPath, setSelectedItems, windowId]);

  const clearDragState = useCallback(() => {
    setDraggedPaths(new Set());
    store.getState().clearDraggingFiles();
    clearDropTarget();
  }, [clearDropTarget, store]);

  const startDrag = useCallback(
    (event: React.DragEvent, item: TreeSelectionItem) => {
      if (dragDisabled) {
        event.preventDefault();
        return;
      }

      const items = collapseNestedTreeItems(selectedPathsRef.current.has(item.path) ? getSelectedItems() : [item]);
      const canMove =
        canUpdateFiles &&
        !movingRef.current &&
        store.getState().actingFiles.size === 0 &&
        items.every((selected) => directoriesRef.current[selected.parent]?.writable);
      const editorItems = items
        .filter((selected) => !selected.entry.directory)
        .map((selected) => ({ item: selected, capabilities: getDirectoryCapabilities(selected.parent) }));
      if (!canMove && editorItems.length === 0) {
        event.preventDefault();
        return;
      }

      setFileTreeEditorDragData(event.dataTransfer, editorItems);
      event.dataTransfer.setData('text/plain', items.map((entry) => entry.path).join('\n'));
      event.dataTransfer.effectAllowed = canMove ? 'copyMove' : 'copy';
      setHorizontalDragScrollLocked(true);
      if (!canMove) return;

      setDraggedPaths(new Set(items.map((entry) => entry.path)));
      store.getState().doDragFileGroups(groupTreeItems(items));
      event.dataTransfer.setData('application/x-calagopus-file-manager', 'move');
    },
    [canUpdateFiles, dragDisabled, getDirectoryCapabilities, getSelectedItems, setHorizontalDragScrollLocked, store],
  );

  const uploadDroppedFiles = async (dataTransfer: DataTransfer, target: string) => {
    try {
      const files = await getFilesFromDataTransfer(dataTransfer);
      if (files.length === 0) return;

      await store.getState().fileUploader.uploadFilesToDirectory(target, files);
    } catch (error) {
      addToast(httpErrorToHuman(error), 'error');
    }
  };

  const getDropDestination = (event: React.DragEvent<HTMLDivElement>) => {
    const origin = event.target;
    if (!(origin instanceof Element)) return null;

    const element = origin.closest<HTMLElement>('[data-file-tree-drop-target]');
    if (!element || !event.currentTarget.contains(element)) return null;

    const target = element.dataset.fileTreeDropTarget;
    if (!target) return null;

    const highlightElement =
      target === ROOT_DIRECTORY && element.dataset.fileTreeDirectory !== target ? treeRef.current : element;

    return {
      target,
      writable: element.dataset.fileTreeDropWritable === 'true',
      highlightElement,
    };
  };

  const onTreeDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    const internalMove = store.getState().draggingFileGroups.length > 0;
    const externalUpload = !internalMove && isExternalFileDrag(event.dataTransfer);
    if (!externalUpload && !internalMove) return;

    event.preventDefault();
    event.stopPropagation();
    setHorizontalDragScrollLocked(true);
    const destination = getDropDestination(event);
    const allowed = destination
      ? externalUpload
        ? canCreateFiles && destination.writable
        : canMoveToDirectory(destination.target, destination.writable)
      : false;

    if (!allowed || !destination) {
      event.dataTransfer.dropEffect = 'none';
      clearDropTarget();
      return;
    }

    if (externalUpload) {
      event.dataTransfer.dropEffect = 'copy';
    } else {
      event.dataTransfer.dropEffect = 'move';
    }
    if (destination.highlightElement) {
      highlightDropTarget(destination.target, destination.highlightElement);
      scheduleDropTargetClear(750);
    }
  };

  const onTreeDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    scheduleDropTargetClear();
  };

  const onTreeDrop = (event: React.DragEvent<HTMLDivElement>) => {
    const internalMove = store.getState().draggingFileGroups.length > 0;
    const externalUpload = !internalMove && isExternalFileDrag(event.dataTransfer);
    if (!externalUpload && !internalMove) return;

    event.preventDefault();
    event.stopPropagation();
    const destination = getDropDestination(event);
    clearDropTarget();
    if (!destination) return;

    if (externalUpload) {
      if (!canCreateFiles || !destination.writable) return;

      void uploadDroppedFiles(event.dataTransfer, destination.target);
      return;
    }

    if (!canMoveToDirectory(destination.target, destination.writable)) return;

    getDropHandlers<HTMLDivElement>(destination.target, destination.writable).onDrop(event);
    clearSelectedItems();
    setDraggedPaths(new Set());
  };

  return (
    <ContextMenu
      enabled={canCreateFiles && createTargetWritable && !moving}
      items={[
        {
          type: 'action',
          icon: faFileCirclePlus,
          label: t('pages.server.files.quickAction.newFile', {}),
          onClick: openCreateFile,
          color: 'gray',
        },
        {
          type: 'action',
          icon: faFolderPlus,
          label: t('pages.server.files.quickAction.newDirectory', {}),
          onClick: openCreateDirectory,
          color: 'gray',
        },
        {
          type: 'action',
          icon: faLink,
          label: t('pages.server.files.button.symlink', {}),
          onClick: openCreateSymlink,
          color: 'gray',
        },
      ]}
      registry={window.extensionContext.extensionRegistry.pages.server.files.newFileContextMenu}
      registryProps={{}}
    >
      {({ openMenu }) => (
        <Card
          ref={treeRef}
          p={0}
          className='flex h-full min-h-full w-full flex-col overflow-hidden transition-colors'
          data-file-manager-tree
          data-file-tree-directory={ROOT_DIRECTORY}
          data-file-tree-drop-target={ROOT_DIRECTORY}
          data-file-tree-drop-writable={String(directories[ROOT_DIRECTORY]?.writable ?? false)}
          onContextMenu={(event) => {
            const target = event.target;
            if (
              !canCreateFiles ||
              !createTargetWritable ||
              moving ||
              !(target instanceof Element) ||
              target.closest('[data-file-manager-tree-row], [data-file-manager-tree-toolbar], button, a, input')
            ) {
              return;
            }

            event.preventDefault();
            event.stopPropagation();
            openMenu(event.clientX, event.clientY);
          }}
          onDragOver={onTreeDragOver}
          onDragLeave={onTreeDragLeave}
          onDrop={onTreeDrop}
        >
          <FileTreeToolbar
            collapsed={collapsed}
            onToggleCollapsed={onToggleCollapsed}
            allSelected={allVisibleItemsSelected}
            someSelected={someVisibleItemsSelected}
            hasVisibleItems={visiblePaths.length > 0}
            moving={moving}
            canCreateFiles={canCreateFiles}
            createTargetWritable={createTargetWritable}
            searchOpen={searchOpen}
            searchQuery={searchQuery}
            searchLoading={searchLoading}
            searchError={searchError}
            treeLoading={treeLoading}
            analysisAvailable={directories[createTarget]?.primary ?? directories[ROOT_DIRECTORY]?.primary ?? false}
            onToggleAll={toggleAllVisibleItems}
            onOpenSearch={() => setSearchOpen(true)}
            onCloseSearch={closeSearch}
            onSearchChange={changeSearchQuery}
            onOpenAdvancedSearch={openAdvancedSearch}
            onOpenCreateMenu={openMenu}
            onUploadFiles={openFileUpload}
            onUploadDirectory={openFolderUpload}
            onUploadUrl={openUrlUpload}
            onAnalysis={openAnalysis}
            onReload={reloadTree}
          />

          {/* Reserves the same scrollbar gutter as the rows' viewport so the fluid name column lines up. */}
          <div
            data-file-manager-tree-header
            className='file-manager-tree-viewport shrink-0 overflow-hidden border-b border-(--mantine-color-default-border)'
          >
            <div
              ref={headerRef}
              role='row'
              className='grid h-8 min-w-(--file-manager-tree-min-content-width) grid-cols-(--file-manager-tree-columns) items-center gap-x-2 text-xs font-medium text-(--mantine-color-dimmed) will-change-transform'
            >
              <span className='pl-2.5'>{t('common.table.columns.name', {})}</span>
              <span>{t('common.table.columns.size', {})}</span>
              <span>{t('pages.server.files.table.columns.modified', {})}</span>
              <span aria-hidden='true' />
            </div>
          </div>

          <FileMassContextMenu
            directory={massSelectionDirectory ?? undefined}
            files={massSelectionFiles}
            writableDirectory={
              massSelectionDirectory ? getRenderedCapabilities(massSelectionDirectory).writable : undefined
            }
          >
            {({ openMassMenu }) => (
              <FileTreeVirtualList
                rows={rows}
                itemsByPath={itemsByPath}
                activePath={activePath}
                selectedPaths={selectedPaths}
                draggedPaths={draggedPaths}
                rowHeight={rowHeight}
                moving={moving}
                canUpdateFiles={canUpdateFiles}
                dragDisabled={dragDisabled}
                preferPhysicalSize={preferPhysicalSize}
                massSelectionDirectory={massSelectionDirectory}
                openMassMenu={openMassMenu}
                headerRef={headerRef}
                viewportRef={viewportRef}
                scrollToRowRef={scrollToRowRef}
                getDirectoryCapabilities={getRenderedCapabilities}
                isDirectoryWritable={isDirectoryWritable}
                onSelectedStart={onSelectedStart}
                onSelected={onSelected}
                onOpen={openItem}
                onSelect={selectSingleItem}
                onToggleSelection={toggleItemSelection}
                onStartDrag={startDrag}
                onDragEnd={clearDragState}
                onCreateFileIn={openCreateFileIn}
                onCreateDirectoryIn={openCreateDirectoryIn}
                onLoadPage={loadPage}
              />
            )}
          </FileMassContextMenu>
        </Card>
      )}
    </ContextMenu>
  );
}

export default memo(FileTree);
