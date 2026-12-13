import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { AnimatePresence, m } from 'motion/react';
import { ReactNode, useState } from 'react';
import { useLocation } from 'react-router';
import Card from '@/elements/data-display/Card.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import {
  AnimatedHeight,
  CollapsibleAlert,
  type StepDirection,
  stepEase,
  StepItem,
  StepTransition,
} from '@/elements/motion/StepMotion.tsx';
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

export interface AuthRouteState {
  authDirection?: StepDirection;
}

export function authRouteState(authDirection: StepDirection): AuthRouteState {
  return { authDirection };
}

export function useRouteDirection(): StepDirection {
  const location = useLocation();
  const [direction] = useState<StepDirection>(() => {
    const value = (location.state as AuthRouteState | null)?.authDirection;
    return value === 1 || value === -1 ? value : 0;
  });

  return direction;
}

export function AuthAlerts({ error, onCloseError }: { error: string; onCloseError: () => void }) {
  const { t } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);
  const timeOffset = useGlobalStore((state) => state.timeOffset);

  return (
    <div className='flex flex-col w-full'>
      <AnimatePresence initial={false}>
        {Math.abs(timeOffset) > 5000 && (
          <CollapsibleAlert key='clock'>
            <Alert icon={faExclamationTriangle} color='yellow' title={t('common.alert.warning', {})}>
              {t('common.alert.clockOffset', {
                offset: String(Math.round(timeOffset / 1000)),
              })}
            </Alert>
          </CollapsibleAlert>
        )}
        {![settings.app.url, ...settings.app.additionalUrls].includes(window.location.origin) && (
          <CollapsibleAlert key='url'>
            <Alert icon={faExclamationTriangle} color='yellow' title={t('common.alert.warning', {})}>
              {t('pages.auth.alert.urlMismatch', {
                appUrl: settings.app.url,
                currentUrl: window.location.origin,
              }).md()}
            </Alert>
          </CollapsibleAlert>
        )}
        {error && (
          <CollapsibleAlert key='error'>
            <Alert
              icon={faExclamationTriangle}
              color='red'
              title={t('common.alert.error', {})}
              onClose={onCloseError}
              withCloseButton
            >
              {error}
            </Alert>
          </CollapsibleAlert>
        )}
      </AnimatePresence>
    </div>
  );
}

function useArrivedFromStep(direction: number) {
  const [arrived] = useState(() => direction !== 0);
  return arrived;
}

export function StepCard({
  stepKey,
  direction,
  lead,
  children,
}: {
  stepKey: string;
  direction: number;
  lead?: ReactNode;
  children: ReactNode;
}) {
  const arrived = useArrivedFromStep(direction);

  return (
    <Card padding={0}>
      <AnimatedHeight innerClassName='p-(--mantine-spacing-md)' persistKey='auth-card' continueFromPrevious={arrived}>
        {lead && (
          <m.div
            className='mb-(--mantine-spacing-md)'
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: stepEase }}
          >
            {lead}
          </m.div>
        )}
        <StepTransition stepKey={stepKey} direction={direction}>
          {children}
        </StepTransition>
      </AnimatedHeight>
    </Card>
  );
}

export function StepHeader({
  stepKey,
  direction,
  title,
  subtitle,
}: {
  stepKey: string;
  direction: number;
  title: ReactNode;
  subtitle?: ReactNode;
}) {
  const arrived = useArrivedFromStep(direction);

  const titleKey = typeof title === 'string' ? `title:${title}` : `title:${stepKey}`;
  const subtitleKey = typeof subtitle === 'string' ? `subtitle:${subtitle}` : `subtitle:${stepKey}`;

  return (
    <AnimatedHeight persistKey='auth-header' continueFromPrevious={arrived}>
      <StepTransition stepKey={titleKey} direction={direction}>
        <StepItem>
          <Title order={2}>{title}</Title>
        </StepItem>
      </StepTransition>
      <StepTransition stepKey={subtitleKey} direction={direction}>
        {subtitle && (
          <StepItem>
            <Text c='dimmed'>{subtitle}</Text>
          </StepItem>
        )}
      </StepTransition>
    </AnimatedHeight>
  );
}
