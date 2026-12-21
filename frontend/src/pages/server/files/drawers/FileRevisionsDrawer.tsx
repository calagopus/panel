import { faArrowsLeftRight, faCodeCompare, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { DrawerProps } from '@mantine/core';
import { useState } from 'react';
import { createSearchParams, useNavigate } from 'react-router';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import getFileRevisionContent from '@/api/server/files/getFileRevisionContent.ts';
import getFileRevisions from '@/api/server/files/getFileRevisions.ts';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import Card from '@/elements/data-display/Card.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ScrollArea from '@/elements/layout/ScrollArea.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Drawer from '@/elements/overlays/Drawer.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import { bytesToString } from '@/lib/format/size.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverFileRevisionSchema } from '@/lib/schemas/server/files.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

interface Props extends DrawerProps {
  filePath: string;
  onRestore: (content: string) => void;
  getContent?: () => string | undefined;
  onCompare?: (revisionId: number, previousRevisionId?: number) => void;
}

function RevisionRow({
  revision,
  filePath,
  previousRevisionId,
  onRestore,
  getContent,
  onCompare,
}: {
  revision: z.infer<typeof serverFileRevisionSchema>;
  filePath: string;
  previousRevisionId: number | null;
  onRestore: (content: string) => void;
  getContent?: () => string | undefined;
  onCompare?: Props['onCompare'];
}) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const server = useServerStore((state) => state.server);
  const [loading, setLoading] = useState(false);

  const handleRestore = () => {
    setLoading(true);
    getFileRevisionContent(server.uuid, revision.id, filePath)
      .then((content) => {
        onRestore(content);
        addToast(t('pages.server.files.drawer.revisions.restored', {}), 'success');
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setLoading(false));
  };

  const handleCompare = (previousRevisionId?: number) => {
    if (onCompare) {
      onCompare(revision.id, previousRevisionId);
      return;
    }

    const currentContent = previousRevisionId === undefined ? getContent?.() : undefined;
    navigate(
      `/server/${server.uuidShort}/files/diff?${createSearchParams({
        file: filePath,
        revision: String(revision.id),
        ...(previousRevisionId === undefined ? {} : { previousRevision: String(previousRevisionId) }),
      })}`,
      currentContent !== undefined ? { state: { currentContent } } : undefined,
    );
  };

  return (
    <Card className='p-3 rounded-md'>
      <div className='flex items-start gap-3'>
        <Avatar size={24} className='shrink-0 mt-0.5' src={revision.user?.avatar} name={revision.user?.username} />
        <div className='flex-1 min-w-0'>
          <div className='flex items-center gap-2 mb-1'>
            <span className='text-sm font-medium'>#{revision.id}</span>
            {revision.isSnapshot && (
              <Badge size='xs' variant='light' color='blue'>
                {t('pages.server.files.drawer.revisions.badge.fullSnapshot', {})}
              </Badge>
            )}
          </div>
          <div className='flex items-center gap-2 text-xs text-(--mantine-color-dimmed)'>
            <span>{revision.user?.username ?? t('common.system', {})}</span>
            <span>•</span>
            <FormattedTimestamp timestamp={revision.created} />
            <span>•</span>
            <span>{bytesToString(revision.size)}</span>
          </div>
        </div>
        <div className='flex items-center gap-1'>
          <Tooltip label={t('pages.server.files.drawer.revisions.tooltip.viewDiff', {})}>
            <ActionIcon
              size='sm'
              variant='subtle'
              color='gray'
              aria-label={t('pages.server.files.drawer.revisions.tooltip.viewDiff', {})}
              onClick={() => handleCompare()}
            >
              <FontAwesomeIcon icon={faCodeCompare} />
            </ActionIcon>
          </Tooltip>
          {previousRevisionId !== null && (
            <Tooltip label={t('pages.server.files.drawer.revisions.tooltip.compareToPrevious', {})}>
              <ActionIcon
                size='sm'
                variant='subtle'
                color='gray'
                aria-label={t('pages.server.files.drawer.revisions.tooltip.compareToPrevious', {})}
                onClick={() => handleCompare(previousRevisionId)}
              >
                <FontAwesomeIcon icon={faArrowsLeftRight} />
              </ActionIcon>
            </Tooltip>
          )}
          <Tooltip label={t('pages.server.files.drawer.revisions.tooltip.restore', {})}>
            <ActionIcon
              size='sm'
              variant='subtle'
              color='gray'
              aria-label={t('pages.server.files.drawer.revisions.tooltip.restore', {})}
              loading={loading}
              onClick={handleRestore}
            >
              <FontAwesomeIcon icon={faRotateLeft} />
            </ActionIcon>
          </Tooltip>
        </div>
      </div>
    </Card>
  );
}

export default function FileRevisionsDrawer({
  filePath,
  onRestore,
  getContent,
  onCompare,
  opened,
  onClose,
  ...props
}: Props) {
  const { t } = useTranslations();
  const server = useServerStore((state) => state.server);

  const {
    data: revisions,
    loading: isLoading,
    error,
    refetch,
  } = useResource({
    queryKey: queryKeys.server(server.uuid).files.fileRevisions(filePath),
    queryFn: () => getFileRevisions(server.uuid, filePath),
    enabled: opened && !!filePath,
  });

  const handleCompare = onCompare
    ? (revisionId: number, previousRevisionId?: number) => {
        onCompare(revisionId, previousRevisionId);
        onClose();
      }
    : undefined;
  const handleRestore = (content: string) => {
    onRestore(content);
    onClose();
  };

  return (
    <Drawer
      position='right'
      offset={8}
      radius='md'
      opened={opened}
      onClose={onClose}
      title={t('pages.server.files.drawer.revisions.title', {})}
      size='lg'
      {...props}
    >
      <Stack gap='md' className='h-full'>
        <ScrollArea className='flex-1' offsetScrollbars>
          {isLoading ? (
            <Spinner.Centered />
          ) : error && !revisions ? (
            <ErrorState error={httpErrorToHuman(error)} onRetry={refetch} />
          ) : !revisions || revisions.length === 0 ? (
            <div className='flex items-center justify-center py-12 text-(--mantine-color-dimmed)'>
              {t('pages.server.files.drawer.revisions.noRevisions', {})}
            </div>
          ) : (
            <Stack gap='xs'>
              {revisions.map((revision, index) => (
                <RevisionRow
                  key={revision.id}
                  revision={revision}
                  filePath={filePath}
                  previousRevisionId={revisions[index + 1]?.id ?? null}
                  getContent={getContent}
                  onCompare={handleCompare}
                  onRestore={handleRestore}
                />
              ))}
            </Stack>
          )}
        </ScrollArea>
      </Stack>
    </Drawer>
  );
}
