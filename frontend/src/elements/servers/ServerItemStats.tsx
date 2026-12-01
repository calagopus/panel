import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faBan, faHardDrive, faMemory, faMicrochip, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Fragment, ReactNode } from 'react';
import { z } from 'zod';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import { serverStatusInfo } from '@/lib/domain/server.ts';
import { bytesToString, mbToBytes } from '@/lib/format/size.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { useServerStats, useServerStatsUnavailable } from '@/plugins/server/useServerStats.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

function StatusLine({ icon, children }: { icon: ReactNode; children?: ReactNode }) {
  return (
    <div className='col-span-3 flex flex-row items-center justify-center'>
      {icon}
      {children && <p className='ml-2 text-sm'>{children}</p>}
    </div>
  );
}

const blockedIcon = <FontAwesomeIcon size='1x' icon={faBan} color='red' />;
const warningIcon = <FontAwesomeIcon size='1x' icon={faTriangleExclamation} color='yellow' />;

export default function ServerItemStats({ server }: { server: z.infer<typeof serverSchema> }) {
  const { t } = useTranslations();
  const stats = useServerStats(server);
  const statsUnavailable = useServerStatsUnavailable(server);

  if (server.isSuspended) {
    return <StatusLine icon={blockedIcon}>{t('common.server.state.suspended', {})}</StatusLine>;
  }
  if (server.isTransferring) {
    return <StatusLine icon={<Spinner size={16} />}>{t('common.server.state.transferring', {})}</StatusLine>;
  }
  if (server.nodeMaintenanceEnabled) {
    return <StatusLine icon={blockedIcon}>{t('common.server.state.nodeMaintenance', {})}</StatusLine>;
  }
  if (server.status) {
    const status = serverStatusInfo[server.status];
    return <StatusLine icon={status.failed ? warningIcon : <Spinner size={16} />}>{status.label()}</StatusLine>;
  }
  if (!stats) {
    return statsUnavailable ? (
      <StatusLine icon={warningIcon}>{t('common.server.state.resourcesUnavailable', {})}</StatusLine>
    ) : (
      <StatusLine icon={<Spinner size={16} />} />
    );
  }

  const unlimited = t('common.unlimited', {});
  const metrics: { icon: IconDefinition; value: string; limit: string }[] = [
    {
      icon: faMicrochip,
      value: `${stats.cpuAbsolute.toFixed(2)}%`,
      limit: server.limits.cpu !== 0 ? `${server.limits.cpu}%` : unlimited,
    },
    {
      icon: faMemory,
      value: bytesToString(stats.memoryBytes),
      limit: server.limits.memory !== 0 ? bytesToString(mbToBytes(server.limits.memory)) : unlimited,
    },
    {
      icon: faHardDrive,
      value: bytesToString(stats.diskBytes),
      limit: server.limits.disk !== 0 ? bytesToString(mbToBytes(server.limits.disk)) : unlimited,
    },
  ];

  return (
    <div className='flex flex-col sm:flex-row justify-center'>
      {metrics.map((metric, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <>
              <Divider mx='sm' orientation='vertical' className='hidden sm:block' />
              <Divider my='xs' className='sm:hidden' />
            </>
          )}

          <div className='flex gap-2 text-sm justify-start sm:justify-center items-center'>
            <FontAwesomeIcon icon={metric.icon} className='size-5 flex-none' />
            <div>
              <span className='mr-1'>{metric.value}</span>
              <span className='inline-block text-xs text-(--mantine-color-dimmed)'>/ {metric.limit}</span>
            </div>
          </div>
        </Fragment>
      ))}
    </div>
  );
}
