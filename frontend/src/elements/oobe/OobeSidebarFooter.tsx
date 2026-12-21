import { Group, Progress, Text } from '@mantine/core';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface Props {
  complete: number;
  total: number;
}

export default function OobeSidebarFooter({ complete, total }: Props) {
  const { t } = useTranslations();

  const pct = Math.trunc((complete / total) * 100);

  return (
    <div className='border border-(--mantine-color-default-border) rounded-lg mt-auto p-2 justify-between items-center min-h-fit'>
      <Progress value={pct} color='blue' radius='xl' mb={6} />
      <Group justify='space-between'>
        <Text size='sm'>{t('pages.oobe.sidebar.progress', { complete, total })}</Text>
        <Text size='sm'>{pct}%</Text>
      </Group>
    </div>
  );
}
