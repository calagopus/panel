import { faClock, faEthernet, faHardDrive, faMemory, faMicrochip } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import StatCard from '@/elements/data-display/StatCard.tsx';
import RollingDuration from '@/elements/time/RollingDuration.tsx';
import { bytesToString, mbToBytes } from '@/lib/format/size.ts';
import { serverDatabaseInstanceSchema } from '@/lib/schemas/server/databaseInstances.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

export default function DatabaseInstanceDetails({
  instance,
}: {
  instance: z.infer<typeof serverDatabaseInstanceSchema>;
}) {
  const { t } = useTranslations();
  const usage = useServerStore((state) => state.databaseInstanceUsage);

  const statsPending = !usage;
  const offline = !usage || usage.state === 'offline';
  const host = instance.host ? `${instance.host}${instance.port ? `:${instance.port}` : ''}` : null;

  return (
    <div className='flex flex-col space-y-4'>
      <StatCard
        icon={faEthernet}
        label={t('common.table.columns.address', {})}
        copyOnClick={!!host}
        redact={!!host}
        value={host ?? t('common.na', {})}
      />
      <StatCard
        icon={faClock}
        label={t('common.stat.uptime', {})}
        loading={statsPending}
        value={offline ? t('common.enum.serverState.offline', {}) : <RollingDuration milliseconds={usage.uptime} />}
      />
      <StatCard
        icon={faMicrochip}
        label={t('common.stat.cpuLoad', {})}
        loading={statsPending}
        value={offline ? t('common.enum.serverState.offline', {}) : `${usage.cpuAbsolute.toFixed(2)}%`}
        limit={instance.cpu !== 0 ? `${instance.cpu}%` : t('common.unlimited', {})}
      />
      <StatCard
        icon={faMemory}
        label={t('common.stat.memoryLoad', {})}
        loading={statsPending}
        value={offline ? t('common.enum.serverState.offline', {}) : bytesToString(usage.memoryBytes)}
        limit={instance.memory !== 0 ? bytesToString(mbToBytes(instance.memory)) : t('common.unlimited', {})}
      />
      <StatCard
        icon={faHardDrive}
        label={t('common.stat.diskUsage', {})}
        loading={statsPending}
        value={bytesToString(usage?.diskBytes ?? 0)}
        limit={instance.disk !== 0 ? bytesToString(mbToBytes(instance.disk)) : t('common.unlimited', {})}
      />
    </div>
  );
}
