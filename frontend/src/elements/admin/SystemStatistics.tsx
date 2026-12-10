import { faCloudDownload, faDatabase, faMemory, faMicrochip, faUserLarge } from '@fortawesome/free-solid-svg-icons';
import { faChartBar } from '@fortawesome/free-solid-svg-icons/faChartBar';
import { Stat } from '@mantine/core';
import { ReactNode, useMemo, useState } from 'react';
import { z } from 'zod';
import ChartBlock from '@/elements/charts/ChartBlock.tsx';
import ChartLegend from '@/elements/charts/ChartLegend.tsx';
import ChartSyncGroup from '@/elements/charts/ChartSyncGroup.tsx';
import StreamChart from '@/elements/charts/StreamChart.tsx';
import Card from '@/elements/data-display/Card.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import SemiCircleProgress from '@/elements/feedback/SemiCircleProgress.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Text from '@/elements/typography/Text.tsx';
import { formatBytes, formatBytesRate, formatPercent, useStreamChart } from '@/lib/chart.ts';
import { bytesToString, mbToBytes } from '@/lib/format/size.ts';
import { usagePercent, usagePercentColor } from '@/lib/format/usage.ts';
import { adminSystemStatisticsSchema } from '@/lib/schemas/admin/system.ts';
import { useWebsocket } from '@/plugins/websocket/useWebsocket.ts';
import { useToast } from '@/providers/ToastProvider.tsx';

export interface SystemStatisticsLabels {
  cpu: string;
  memory: string;
  disk: string;
  network: string;
  resourcesCard: string;
  graphsCard: string;
  cpuLoad: string;
  memoryUsage: string;
  diskIo: string;
  networkTraffic: string;
  diskRead: string;
  diskWrite: string;
  inbound: string;
  outbound: string;
  connectionLost: string;
  cpuThreads: (model: string, threads: number) => string;
  memoryUsedByProcess: (size: string) => string;
  available: (size: string) => string;
  networkIn: (size: string) => string;
  networkOut: (size: string) => string;
}

function ResourceStat({
  label,
  value,
  suffix,
  children,
}: {
  label: string;
  value?: ReactNode;
  suffix?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stat
      size='xs'
      className='flex-1'
      classNames={{ body: 'flex-1 items-center text-center md:items-end md:text-right' }}
    >
      <Stat.Label>{label}</Stat.Label>
      {value !== undefined && <Stat.Value suffix={suffix}>{value}</Stat.Value>}
      {children}
    </Stat>
  );
}

export default function SystemStatistics({ wsPath, labels }: { wsPath: string; labels: SystemStatisticsLabels }) {
  const { addToast } = useToast();

  const [stats, setStats] = useState<z.infer<typeof adminSystemStatisticsSchema> | null>(null);

  const cpu = useStreamChart({
    series: useMemo(() => [labels.cpu], [labels.cpu]),
    format: formatPercent,
    min: 10,
  });
  const memory = useStreamChart({
    series: useMemo(() => [labels.memory], [labels.memory]),
    format: formatBytes,
    scale: 'binary',
    min: mbToBytes(64),
    limit: stats?.memory.total ?? null,
  });
  const disk = useStreamChart({
    series: useMemo(() => [labels.diskRead, labels.diskWrite], [labels.diskRead, labels.diskWrite]),
    format: formatBytesRate,
    scale: 'binary',
  });
  const network = useStreamChart({
    series: useMemo(() => [labels.inbound, labels.outbound], [labels.inbound, labels.outbound]),
    format: formatBytesRate,
    scale: 'binary',
  });

  useWebsocket({
    path: wsPath,
    schema: adminSystemStatisticsSchema,
    reconnectDelay: 5000,
    onMessage: (data) => {
      setStats(data);
      cpu.push(data.cpu.used);
      memory.push(data.memory.used);
      disk.push([data.disk.readingRate, data.disk.writingRate]);
      network.push([data.network.receivingRate, data.network.sendingRate]);
    },
    onConnectionLost: () => {
      setStats(null);
      addToast(labels.connectionLost, 'error');
    },
  });

  if (!stats) {
    return <Spinner.Centered />;
  }

  const memoryPercent = (stats.memory.used / stats.memory.total) * 100;
  const diskPercent =
    usagePercent(
      stats.disk.used,
      stats.disk.available !== undefined ? stats.disk.used + stats.disk.available : stats.disk.total,
    ) ?? 0;

  return (
    <>
      <div className='mt-4'>
        <TitleCard title={labels.resourcesCard} icon={faUserLarge}>
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
            <Card>
              <div className='flex flex-col md:flex-row gap-4 md:items-center'>
                <div className='flex justify-center md:flex-1'>
                  <SemiCircleProgress
                    transitionDuration={900}
                    value={stats.cpu.used}
                    label={<>{stats.cpu.used.toFixed(1)}%</>}
                    filledSegmentColor={usagePercentColor(stats.cpu.used)}
                  />
                </div>
                <ResourceStat label={labels.cpu} value={labels.cpuThreads(stats.cpu.model, stats.cpu.threads)} />
              </div>
            </Card>
            <Card>
              <div className='flex flex-col md:flex-row gap-4 md:items-center'>
                <div className='flex justify-center md:flex-1'>
                  <SemiCircleProgress
                    transitionDuration={900}
                    value={memoryPercent}
                    label={<>{memoryPercent.toFixed(1)}%</>}
                    filledSegmentColor={usagePercentColor(memoryPercent)}
                  />
                </div>
                <ResourceStat
                  label={labels.memory}
                  value={bytesToString(stats.memory.used)}
                  suffix={`/ ${bytesToString(stats.memory.total)}`}
                >
                  <Text size='xs' c='dimmed'>
                    {labels.memoryUsedByProcess(bytesToString(stats.memory.usedProcess))}
                  </Text>
                  {stats.memory.available !== undefined && (
                    <Text size='xs' c='dimmed'>
                      {labels.available(bytesToString(stats.memory.available))}
                    </Text>
                  )}
                </ResourceStat>
              </div>
            </Card>
            <Card>
              <div className='flex flex-col md:flex-row gap-4 md:items-center'>
                <div className='flex justify-center md:flex-1'>
                  <SemiCircleProgress
                    transitionDuration={900}
                    value={diskPercent}
                    label={<>{diskPercent.toFixed(1)}%</>}
                    filledSegmentColor={usagePercentColor(diskPercent)}
                  />
                </div>
                <ResourceStat
                  label={labels.disk}
                  value={bytesToString(stats.disk.used)}
                  suffix={`/ ${bytesToString(stats.disk.total)}`}
                >
                  {stats.disk.available !== undefined && (
                    <Text size='xs' c='dimmed'>
                      {labels.available(bytesToString(stats.disk.available))}
                    </Text>
                  )}
                </ResourceStat>
              </div>
            </Card>
            <Card>
              <div className='flex flex-col md:flex-row gap-4 md:items-center'>
                <div className='flex justify-center md:flex-1'>
                  <div className='h-25 w-full max-w-60'>
                    <StreamChart {...network.props} compact />
                  </div>
                </div>
                <ResourceStat label={labels.network}>
                  <div className='flex flex-col items-center md:items-end gap-1 text-sm'>
                    <ChartLegend series={network.series} />
                  </div>
                  <p className='flex gap-3 text-xs text-(--mantine-color-dimmed)'>
                    <span>{labels.networkIn(bytesToString(stats.network.received))}</span>
                    <span>{labels.networkOut(bytesToString(stats.network.sent))}</span>
                  </p>
                </ResourceStat>
              </div>
            </Card>
          </div>
        </TitleCard>
      </div>
      <div className='mt-4'>
        <TitleCard title={labels.graphsCard} icon={faChartBar}>
          <ChartSyncGroup>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              <ChartBlock icon={faMicrochip} title={labels.cpuLoad} value={cpu.value}>
                <StreamChart {...cpu.props} />
              </ChartBlock>
              <ChartBlock icon={faMemory} title={labels.memoryUsage} value={memory.value}>
                <StreamChart {...memory.props} />
              </ChartBlock>
              <ChartBlock icon={faDatabase} title={labels.diskIo} legend={<ChartLegend {...disk.legend} />}>
                <StreamChart {...disk.props} />
              </ChartBlock>
              <ChartBlock
                icon={faCloudDownload}
                title={labels.networkTraffic}
                legend={<ChartLegend {...network.legend} />}
              >
                <StreamChart {...network.props} />
              </ChartBlock>
            </div>
          </ChartSyncGroup>
        </TitleCard>
      </div>
    </>
  );
}
