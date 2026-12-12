import { faKey } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { z } from 'zod';
import ActivityInfoButton from '@/elements/activity/ActivityInfoButton.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import { TableData, TableRow } from '@/elements/data-display/Table.tsx';
import TableLink from '@/elements/data-display/TableLink.tsx';
import ThemeIcon from '@/elements/data-display/ThemeIcon.tsx';
import Group from '@/elements/layout/Group.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import RedactedText from '@/elements/typography/RedactedText.tsx';
import { activitySchema } from '@/lib/schemas/activity.ts';
import { adminActivitySchema } from '@/lib/schemas/admin/activity.ts';
import { serverActivitySchema } from '@/lib/schemas/server/activity.ts';
import { userActivitySchema } from '@/lib/schemas/user/activity.ts';
import { buildAdminApiKeyFilterSearch, buildUserFilterSearch } from '@/plugins/useUserFilter.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Activity =
  | z.infer<typeof activitySchema>
  | z.infer<typeof adminActivitySchema>
  | z.infer<typeof userActivitySchema>
  | z.infer<typeof serverActivitySchema>;

interface ActivityRowProps {
  activity: Activity;
  showAvatar?: boolean;
  avatar?: { avatar?: string | null; username?: string | null } | null;
  accountScoped?: boolean;
  linkActor?: boolean;
  actions?: ReactNode;
}

export default function ActivityRow({
  activity,
  showAvatar = false,
  avatar = null,
  accountScoped = false,
  linkActor = false,
  actions,
}: ActivityRowProps) {
  const { t } = useTranslations();
  const [searchParams] = useSearchParams();

  const adminApiKey = (activity as z.infer<typeof adminActivitySchema>).adminApiKey ?? null;
  const apiKeyBadge = activity.apiKey ? (
    <Tooltip label={t('common.apiWithKey', { name: activity.apiKey.name })}>
      <Badge size='sm' variant='light' tt='none' className='w-max!' leftSection={<FontAwesomeIcon icon={faKey} />}>
        {activity.apiKey.name}
      </Badge>
    </Tooltip>
  ) : null;
  const impersonatedBy = activity.impersonator
    ? t('common.impersonatedBy', { username: activity.impersonator.username })
    : null;

  let actor: ReactNode;
  if (accountScoped) {
    actor = (
      <Group gap={4}>
        {impersonatedBy}
        {apiKeyBadge ?? (impersonatedBy ? `(${t('common.web', {})})` : t('common.web', {}))}
      </Group>
    );
  } else {
    const activityUser = (activity as z.infer<typeof activitySchema>).user;
    const impersonatorSuffix = impersonatedBy ? `(${impersonatedBy})` : null;

    if (activityUser) {
      actor = (
        <Group gap={4}>
          {linkActor ? (
            <TableLink to={{ search: buildUserFilterSearch(searchParams, activityUser.uuid) }}>
              {activityUser.username}
            </TableLink>
          ) : (
            activityUser.username
          )}
          {apiKeyBadge}
          {impersonatorSuffix}
        </Group>
      );
    } else if (adminApiKey) {
      actor = (
        <Group gap={4}>
          {linkActor ? (
            <TableLink to={{ search: buildAdminApiKeyFilterSearch(searchParams, adminApiKey.uuid) }}>
              {adminApiKey.name}
            </TableLink>
          ) : (
            adminApiKey.name
          )}
          <Badge
            size='sm'
            variant='light'
            color='grape'
            tt='none'
            className='w-max!'
            leftSection={<FontAwesomeIcon icon={faKey} />}
          >
            {t('common.adminApiKey', {})}
          </Badge>
          {impersonatorSuffix}
        </Group>
      );
    } else {
      const isSchedule = 'isSchedule' in activity && activity.isSchedule;
      actor = (
        <>
          {isSchedule ? t('common.schedule', {}) : t('common.system', {})}
          {impersonatorSuffix}
        </>
      );
    }
  }

  return (
    <TableRow>
      {showAvatar ? (
        <TableData>
          {adminApiKey ? (
            <ThemeIcon size={20} radius='xl' variant='light' color='grape'>
              <FontAwesomeIcon icon={faKey} size='xs' />
            </ThemeIcon>
          ) : (
            <Avatar size={20} className='select-none' src={avatar?.avatar} name={avatar?.username ?? undefined} />
          )}
        </TableData>
      ) : null}

      <TableData>{actor}</TableData>

      <TableData>
        <Code>{activity.event}</Code>
      </TableData>

      <TableData>
        <Code>{activity.ip ? <RedactedText value={activity.ip} /> : t('common.na', {})}</Code>
      </TableData>

      <TableData>
        <FormattedTimestamp timestamp={activity.created} />
      </TableData>

      <TableData>
        <Group gap={4} justify='right' wrap='nowrap'>
          {actions}
          {Object.keys(activity.data ?? {}).length > 0 ? <ActivityInfoButton activity={activity} /> : null}
        </Group>
      </TableData>
    </TableRow>
  );
}
