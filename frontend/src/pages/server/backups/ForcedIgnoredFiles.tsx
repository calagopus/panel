import Stack from '@/elements/layout/Stack.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

export default function ForcedIgnoredFiles() {
  const { t } = useTranslations();
  const forcedIgnoredFiles = useServerStore((state) => state.server.eggConfiguration?.backupIgnoredFiles);

  if (!forcedIgnoredFiles?.length) return null;

  return (
    <Stack gap={2}>
      <Text size='xs' c='dimmed'>
        {t('pages.server.backups.forcedIgnoredFiles', {})}
      </Text>
      <Code block className='max-h-40 overflow-auto'>
        {forcedIgnoredFiles.join('\n')}
      </Code>
    </Stack>
  );
}
