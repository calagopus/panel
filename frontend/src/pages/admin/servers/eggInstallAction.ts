import { faDownload } from '@fortawesome/free-solid-svg-icons';
import type { FieldActionFactory, FieldActionTargets } from '@/lib/fieldActions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export const eggInstallAction =
  (
    t: ReturnType<typeof useTranslations>['t'],
    onClick: () => void,
  ): FieldActionFactory<FieldActionTargets['admin.servers.egg']> =>
  () => ({
    id: 'install',
    label: t('common.button.install', {}),
    description: t('pages.admin.servers.tabs.general.page.form.eggInstallHint', {}),
    icon: faDownload,
    permission: ['eggs.create', 'egg-repositories.read'],
    onClick,
  });
