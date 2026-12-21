import classNames from 'classnames';
import { join } from 'pathe';
import { forwardRef, memo, useMemo, useRef } from 'react';
import { FileOpenMode } from 'shared/src/registries/pages/server/files/index.ts';
import { z } from 'zod';
import { TableData, TableRow } from '@/elements/data-display/Table.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import { ContextMenuToggle } from '@/elements/overlays/ContextMenu.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import { isOpenableFile, isViewableArchive } from '@/lib/files/files.ts';
import { bytesProgressString, bytesToString } from '@/lib/format/size.ts';
import { serverDirectoryEntrySchema } from '@/lib/schemas/server/files.ts';
import { useDraggedFileMove } from '@/pages/server/files/hooks/useDraggedFileMove.ts';
import useFileUpload from '@/pages/server/files/hooks/useFileUpload.ts';
import useOpenFileInNewTab from '@/pages/server/files/hooks/useOpenFileInNewTab.ts';
import FileRowContextMenu from '@/pages/server/files/list/FileRowContextMenu.tsx';
import { canPreviewFile, FileSearchPreviewToggle } from '@/pages/server/files/list/FileSearchPreview.tsx';
import FileUploadStatus from '@/pages/server/files/list/FileUploadStatus.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useFileManagerApi, useFileManagerStore } from '@/stores/fileManager.ts';
import FileRowIcon from './FileRowIcon.tsx';

function FileRowCheckbox({
  file,
  isSelected,
  toggleSelected,
}: {
  file: z.infer<typeof serverDirectoryEntrySchema>;
  isSelected: boolean;
  toggleSelected: (range: boolean) => void;
}) {
  const anyActing = useFileManagerStore((state) => state.actingFiles.size > 0);

  return (
    <td
      className='pl-4 relative cursor-pointer w-10 text-center py-2'
      onClick={(e) => {
        e.stopPropagation();
        if (!anyActing) toggleSelected(e.shiftKey);
      }}
    >
      <Checkbox
        id={file.name}
        checked={isSelected}
        classNames={{ input: 'cursor-pointer!' }}
        disabled={anyActing}
        readOnly
      />
    </td>
  );
}

export interface FileRowProps {
  file: z.infer<typeof serverDirectoryEntrySchema>;
  handleOpen: (openMode: FileOpenMode, file?: z.infer<typeof serverDirectoryEntrySchema>) => void;
  openMassMenu: (x: number, y: number) => void;
  clickOnce: boolean;
  preferPhysicalSize: boolean;
  dataIndex?: number;
}

const FileRow = forwardRef<HTMLTableRowElement, FileRowProps>(function FileRow(
  { file, handleOpen, openMassMenu, clickOnce, preferPhysicalSize, dataIndex },
  ref,
) {
  const { t } = useTranslations();
  const canOpenActionBar = useServerCan(['files.read-content', 'files.archive', 'files.update', 'files.delete'], true);
  const canReadContent = useServerCan('files.read-content');
  const canUpdateFiles = useServerCan('files.update');
  const store = useFileManagerApi();
  const openInNewTab = useOpenFileInNewTab();
  const browsingDirectory = useFileManagerStore((state) => state.browsingDirectory);
  const searchInfo = useFileManagerStore((state) => state.searchInfo);
  const browsingWritableDirectory = useFileManagerStore((state) => state.browsingWritableDirectory);
  const browsingFastDirectory = useFileManagerStore((state) => state.browsingFastDirectory);
  const canOpenFile = canReadContent || file.directory || isViewableArchive(file, browsingFastDirectory);
  const anyActing = useFileManagerStore((state) => state.actingFiles.size > 0);
  const isSelected = useFileManagerStore((state) => state.selectedFiles.has(file));
  const isActing = useFileManagerStore(
    (state) => state.actingFiles.has(file) && state.actingFilesSource === state.browsingDirectory,
  );
  const isDraggingSource = useFileManagerStore(
    (state) => state.draggingFiles.has(file) && state.draggingFilesSource === state.browsingDirectory,
  );
  const upload = useFileUpload(searchInfo?.root ?? browsingDirectory, file.name);

  const searchPath = searchInfo ? join('/', searchInfo.root, file.name) : null;
  const targetDirectory = file.directory ? join(browsingDirectory, file.name) : null;
  const { moving, isDropTarget, getDropHandlers } = useDraggedFileMove({ targetDirectory });
  const openMode = useMemo(() => isOpenableFile(file, store.getState()), [file, browsingFastDirectory, store]);

  const toggleSelected = (range: boolean) => {
    const state = store.getState();
    if (range) {
      state.setFileRangeSelected(file, !isSelected);
    } else {
      state.toggleSelectedFile(file);
    }
  };

  const clickCount = useRef(0);
  const clickTimer = useRef<NodeJS.Timeout | null>(null);
  const canDragFile = !searchInfo && canUpdateFiles && browsingWritableDirectory && !anyActing && !moving;
  const fileIsDropTarget = !!targetDirectory && isDropTarget(targetDirectory);

  const handleDragStart = (e: React.DragEvent<HTMLElement>) => {
    if (!canDragFile) {
      e.preventDefault();
      return;
    }

    const state = store.getState();
    const files = state.selectedFiles.has(file) ? state.selectedFiles.values() : [file];

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-calagopus-file-manager', 'move');
    e.dataTransfer.setData('text/plain', files.map((file) => file.name).join('\n'));
    state.doDragFiles(files);
  };

  const handleClick = (e: React.MouseEvent<HTMLTableRowElement>) => {
    clickCount.current += 1;

    if (clickTimer.current) return;

    const state = store.getState();

    if (state.actingFiles.size === 0) {
      if (e.shiftKey) {
        state.selectFileRange(file);
      } else if (e.ctrlKey || e.metaKey) {
        state.toggleSelectedFile(file);
      } else if (isSelected) {
        if (state.selectedFiles.size > 1) {
          state.selectFile(file);
        } else {
          state.removeSelectedFile(file);
        }
      } else {
        state.selectFile(file);
      }
    }

    clickTimer.current = setTimeout(() => {
      if (clickCount.current >= 2 && canOpenFile) {
        handleOpen(openMode, file);
      }

      clickCount.current = 0;
      clickTimer.current = null;
    }, 250);
  };

  const getBgColor = () => {
    if (fileIsDropTarget) {
      return 'var(--mantine-color-green-light)';
    }
    if (isDraggingSource) {
      return 'var(--mantine-color-blue-light)';
    }
    if (isActing) {
      return 'var(--mantine-color-orange-light)';
    }
    if (isSelected) {
      return 'var(--mantine-color-blue-light)';
    }
    if (upload) {
      return upload.active ? 'var(--mantine-color-green-light)' : 'var(--mantine-color-yellow-light)';
    }
    return undefined;
  };

  return (
    <FileRowContextMenu
      file={file}
      openMode={openMode}
      onOpen={() => handleOpen(openMode)}
      directory={searchInfo?.root ?? browsingDirectory}
      upload={upload}
    >
      {({ items, openMenu }) => (
        <TableRow
          ref={ref}
          data-index={dataIndex}
          className={classNames(
            'group',
            isDraggingSource && 'opacity-60',
            clickOnce && canOpenFile && openMode.openable ? 'cursor-pointer select-none' : 'select-none',
          )}
          bg={getBgColor()}
          {...(targetDirectory ? getDropHandlers(targetDirectory) : {})}
          onContextMenu={(e) => {
            e.preventDefault();
            if (isSelected) {
              openMassMenu(e.clientX, e.clientY);
            } else {
              openMenu(e.clientX, e.clientY);
            }
          }}
          onClick={(e) => {
            e.preventDefault();
            if (clickOnce && canOpenFile) {
              handleOpen(openMode, file);
            } else {
              handleClick(e);
            }
          }}
          onMouseDownCapture={(e) => {
            if (e.button === 1) e.preventDefault();
          }}
          onAuxClick={(e) => {
            if (e.button !== 1 || !canOpenFile || !openMode.openable || upload) return;

            e.preventDefault();
            e.stopPropagation();
            openInNewTab(openMode, { browsingDirectory: searchInfo?.root ?? browsingDirectory });
          }}
        >
          {canOpenActionBar ? (
            <FileRowCheckbox file={file} isSelected={isSelected || isActing} toggleSelected={toggleSelected} />
          ) : (
            <td className='w-0'></td>
          )}

          <TableData className='w-full max-w-0'>
            <div className='flex min-w-0 items-center gap-2'>
              {searchPath && canPreviewFile(file) && <FileSearchPreviewToggle path={searchPath} />}
              <Tooltip
                label={t('pages.server.files.tooltip.dragToMove', {})}
                disabled={!canDragFile}
                innerClassName='w-full max-w-fit min-w-0'
              >
                <span
                  draggable={canDragFile}
                  className={classNames(
                    'flex w-full min-w-0 items-center gap-4 overflow-hidden rounded-sm py-0.5 leading-5',
                    canDragFile && 'cursor-grab active:cursor-grabbing',
                  )}
                  onMouseDown={(e) => {
                    if (canDragFile) e.stopPropagation();
                  }}
                  onDragStart={handleDragStart}
                  onDragEnd={() => store.getState().clearDraggingFiles()}
                >
                  <FileRowIcon className='shrink-0 text-(--mantine-color-dimmed)' file={file} />
                  <ScrollingText>{upload ? upload.targetName : file.name}</ScrollingText>
                  {upload && <FileUploadStatus upload={upload} size='sm' />}
                </span>
              </Tooltip>
            </div>
          </TableData>

          <TableData>
            <span className='flex items-center gap-4 min-w-fit text-nowrap'>
              {upload
                ? bytesProgressString(upload.uploaded, upload.total ?? 0)
                : bytesToString(preferPhysicalSize ? file.sizePhysical : file.size)}
            </span>
          </TableData>

          <TableData className='hidden md:table-cell min-w-fit text-nowrap'>
            <FormattedTimestamp timestamp={file.modified} showNA />
          </TableData>

          <ContextMenuToggle items={items} openMenu={openMenu} />
        </TableRow>
      )}
    </FileRowContextMenu>
  );
});

export default memo(FileRow);
