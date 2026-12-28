import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';

export default function DashboardPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <AccountContentContainer title={title}>
      <Stack>
        <Text c='dimmed'>{description}</Text>
      </Stack>
    </AccountContentContainer>
  );
}
