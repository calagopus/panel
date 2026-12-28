import { faBriefcase, faCog, faPeopleGroup, faServer, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function DashboardOverview() {
  const { t } = useTranslations();
  const navigate = useNavigate();

  const destinations = [
    { to: '/instances', label: t('pages.account.home.title', {}), icon: faServer },
    { to: '/activity', label: t('pages.account.activity.title', {}), icon: faBriefcase },
    { to: '/account', label: t('pages.account.account.title', {}), icon: faUser },
    { to: '/settings', label: t('pages.account.settings.title', {}), icon: faCog },
    { to: '/teams', label: t('pages.account.teams.title', {}), icon: faPeopleGroup },
  ];

  return (
    <AccountContentContainer title={t('pages.account.overview.title', {})}>
      <Stack>
        <Text c='dimmed'>{t('pages.account.overview.description', {})}</Text>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-3'>
          {destinations.map((destination) => (
            <Button
              key={destination.to}
              fullWidth
              variant='light'
              color='gray'
              leftSection={<FontAwesomeIcon icon={destination.icon} />}
              onClick={() => navigate(destination.to)}
            >
              {destination.label}
            </Button>
          ))}
        </div>
      </Stack>
    </AccountContentContainer>
  );
}
