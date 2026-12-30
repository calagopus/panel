import Alert from '@/elements/feedback/Alert.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { VariableIssue } from '../lib/variableAnalysis.ts';

export default function VariableIssues({ issues }: { issues: VariableIssue[] | undefined }) {
  const { t } = useTranslations();
  if (!issues?.length) return null;

  return (
    <Alert color='yellow' mb='md'>
      {issues.map(({ variable, kind }) => (
        <div key={variable}>{t(`pages.server.schedules.steps.warning.variable.${kind}`, { variable })}</div>
      ))}
    </Alert>
  );
}
