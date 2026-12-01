import { z } from 'zod';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Card from '@/elements/data-display/Card.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import RedactedText from '@/elements/typography/RedactedText.tsx';
import { formatAllocation } from '@/lib/domain/server.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

function AllocationChip({ content, children, shrink }: { content: string; children: string; shrink?: boolean }) {
  return (
    <CopyOnClick content={content} className={shrink ? 'shrink-0' : 'min-w-0'}>
      <Card
        p='xs'
        hoverable
        className={shrink ? 'leading-[100%] text-nowrap rounded-lg!' : 'leading-[100%] min-w-0 rounded-lg!'}
      >
        <p className='text-sm text-(--mantine-color-dimmed)'>
          {shrink ? (
            children
          ) : (
            <ScrollingText>
              <RedactedText value={children} />
            </ScrollingText>
          )}
        </p>
      </Card>
    </CopyOnClick>
  );
}

export default function ServerAllocation({ server }: { server: z.infer<typeof serverSchema> }) {
  const { t } = useTranslations();

  if (!server.allocation) {
    return (
      <Card p='xs' className='leading-[100%] min-w-0 rounded-lg! max-w-full'>
        <p className='text-sm text-(--mantine-color-dimmed) truncate'>{t('common.server.noAllocation', {})}</p>
      </Card>
    );
  }

  if (server.egg.separatePort) {
    const host = server.allocation.ipAlias ?? server.allocation.ip;
    const port = server.allocation.port.toString();

    return (
      <div className='flex flex-row gap-2 min-w-0'>
        <AllocationChip content={host}>{host}</AllocationChip>
        <AllocationChip content={port} shrink>
          {port}
        </AllocationChip>
      </div>
    );
  }

  const address = formatAllocation(server.allocation);

  return <AllocationChip content={address}>{address}</AllocationChip>;
}
