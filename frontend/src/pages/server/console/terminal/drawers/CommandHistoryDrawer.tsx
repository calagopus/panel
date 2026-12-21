import { faArrowLeft, faClipboard, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { DrawerProps } from '@mantine/core';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { getEmptyPaginationSet } from '@/api/axios.ts';
import getServerActivity from '@/api/server/getServerActivity.ts';
import Button from '@/elements/buttons/Button.tsx';
import { ServerCan } from '@/elements/Can.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import Card from '@/elements/data-display/Card.tsx';
import { Pagination } from '@/elements/data-display/Table.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Group from '@/elements/layout/Group.tsx';
import ScrollArea from '@/elements/layout/ScrollArea.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Drawer from '@/elements/overlays/Drawer.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import Title from '@/elements/typography/Title.tsx';
import { handleCopyToClipboard } from '@/lib/clipboard/copy.ts';
import { isConflictingState } from '@/lib/domain/server.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverActivitySchema } from '@/lib/schemas/server/activity.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

interface CommandDetail {
  command: string;
  user?: string;
  isSchedule?: boolean;
  avatar?: string | null;
  created: Date;
}

export default function CommandHistoryDrawer({ opened, onClose, ...props }: DrawerProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user } = useAuth();
  const server = useServerStore((state) => state.server);
  const state = useServerStore((state) => state.state);
  const socketInstance = useServerStore((state) => state.socketInstance);
  const canSendCommand = useServerCan('control.console');
  const canRequest = useServerCan('activity.read') && !isConflictingState(server, user);

  const [selectedCommand, setSelectedCommand] = useState<CommandDetail | null>(null);

  const {
    data: activities = getEmptyPaginationSet<z.infer<typeof serverActivitySchema>>(),
    loading,
    error,
    setPage,
    refetch,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.server(server.uuid).activity.byEvent(null, 'server:console.command'),
    fetcher: (page) => getServerActivity(server.uuid, null, page, 'server:console.command'),
    modifyParams: false,
    canRequest,
  });

  useEffect(() => {
    if (!opened) return;

    setSelectedCommand(null);
    if (canRequest) refetch();
  }, [opened]);

  const handleRowClick = (activity: z.infer<typeof serverActivitySchema>) => {
    const data = activity.data as { command?: string } | null;
    if (data?.command) {
      setSelectedCommand({
        command: data.command,
        user: activity.user?.username,
        isSchedule: activity.isSchedule,
        avatar: activity.user?.avatar,
        created: activity.created,
      });
    }
  };

  const handleSendCommand = () => {
    if (canSendCommand && selectedCommand && socketInstance && state === 'running') {
      socketInstance.send('send command', selectedCommand.command);
      addToast(t('pages.server.console.drawer.commandHistory.commandSent', {}), 'success');
      setSelectedCommand(null);
    }
  };

  return (
    <Drawer
      position='right'
      offset={8}
      radius='md'
      opened={opened}
      onClose={onClose}
      title={t('pages.server.console.drawer.commandHistory.title', {})}
      size='sm'
      {...props}
    >
      <Stack gap='md' className='h-full'>
        {selectedCommand ? (
          <Stack gap='md' className='flex-1 overflow-hidden'>
            <div className='flex items-center justify-between'>
              <Title order={4}>{t('pages.server.console.drawer.commandHistory.detailTitle', {})}</Title>
              <Button
                variant='subtle'
                size='xs'
                onClick={() => setSelectedCommand(null)}
                leftSection={<FontAwesomeIcon icon={faArrowLeft} />}
              >
                {t('common.button.back', {})}
              </Button>
            </div>

            <Group gap='xs' className='text-sm text-(--mantine-color-dimmed)'>
              <Avatar size={20} src={selectedCommand.avatar} name={selectedCommand.user ?? undefined} />
              <span>
                {selectedCommand.user ??
                  (selectedCommand.isSchedule ? t('common.schedule', {}) : t('common.system', {}))}
              </span>
              <span>•</span>
              <FormattedTimestamp timestamp={selectedCommand.created} />
            </Group>

            <ScrollArea className='flex-1' offsetScrollbars>
              <Code block className='whitespace-pre-wrap break-all p-4 text-sm'>
                {selectedCommand.command}
              </Code>
            </ScrollArea>

            <Group gap='sm'>
              <ServerCan action='control.console'>
                <Button
                  onClick={handleSendCommand}
                  disabled={state !== 'running' || !socketInstance}
                  leftSection={<FontAwesomeIcon icon={faPaperPlane} />}
                  className='flex-1'
                >
                  {t('pages.server.console.drawer.commandHistory.sendButton', {})}
                </Button>
              </ServerCan>
              <Button
                onClick={handleCopyToClipboard(selectedCommand.command, addToast)}
                leftSection={<FontAwesomeIcon icon={faClipboard} />}
                variant='outline'
                className='flex-1'
              >
                {t('pages.server.console.drawer.commandHistory.copyButton', {})}
              </Button>
            </Group>
          </Stack>
        ) : (
          <ScrollArea className='flex-1' offsetScrollbars>
            {activities.total > activities.perPage && (
              <>
                <Pagination data={activities} onPageSelect={setPage} error={error} />
                <Divider my='md' />
              </>
            )}

            {loading && activities.data.length === 0 ? (
              <Spinner.Centered />
            ) : activities.data.length === 0 ? (
              <div className='flex items-center justify-center py-12 text-(--mantine-color-dimmed)'>
                {t('pages.server.console.drawer.commandHistory.noCommands', {})}
              </div>
            ) : (
              <Stack gap='xs'>
                {activities.data.map((activity, index) => {
                  const data = activity.data as { command?: string } | null;
                  if (!data?.command) return null;

                  return (
                    <Card
                      key={`${activity.created.toISOString()}-${index}`}
                      onClick={() => handleRowClick(activity)}
                      className='p-3 rounded-md'
                      hoverable
                    >
                      <div className='flex items-start gap-3'>
                        <Avatar
                          size={24}
                          className='shrink-0 mt-0.5'
                          src={activity.user?.avatar}
                          name={activity.user?.username}
                        />
                        <div className='flex-1 min-w-0'>
                          <Code className='block mb-1.5 text-xs wrap-break-word'>{data.command}</Code>
                          <div className='flex items-center gap-2 text-xs text-(--mantine-color-dimmed)'>
                            <span>
                              {activity.user?.username ??
                                (activity.isSchedule ? t('common.schedule', {}) : t('common.system', {}))}
                            </span>
                            <span>•</span>
                            <FormattedTimestamp timestamp={activity.created} />
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </Stack>
            )}

            {activities.total > activities.perPage && (
              <>
                <Divider my='md' />
                <Pagination data={activities} onPageSelect={setPage} error={error} />
              </>
            )}
          </ScrollArea>
        )}
      </Stack>
    </Drawer>
  );
}
