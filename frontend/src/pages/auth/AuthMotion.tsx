import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import {
  AnimatePresence,
  type Easing,
  LazyMotion,
  m,
  MotionConfig,
  useAnimate,
  useReducedMotion,
  type Variants,
} from 'motion/react';
import { ReactNode, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import Card from '@/elements/data-display/Card.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

const loadMotionFeatures = () => import('@/lib/motionFeatures.ts').then((module) => module.default);

export const authEase: Easing = [0.22, 1, 0.36, 1];

export function AuthMotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion='user'>{children}</MotionConfig>
    </LazyMotion>
  );
}

export type StepDirection = -1 | 0 | 1;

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

export function useStepDirection<T extends string>(order: readonly T[], view: T) {
  const routeDirection = useRouteDirection();
  const [previous, setPrevious] = useState(view);
  const [direction, setDirection] = useState<StepDirection>(routeDirection);

  if (view !== previous) {
    setPrevious(view);
    setDirection(order.indexOf(view) < order.indexOf(previous) ? -1 : 1);
  }

  return direction;
}

const stepVariants: Variants = {
  initial: (direction: number) => ({ opacity: 0, x: direction * 28 }),
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.28, ease: authEase, staggerChildren: 0.035, delayChildren: 0.03 },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -28,
    transition: { duration: 0.14, ease: 'easeIn' },
  }),
};

const itemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: authEase } },
};

export function StepTransition({
  stepKey,
  direction,
  className,
  children,
}: {
  stepKey: string;
  direction: number;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <AnimatePresence mode='wait' custom={direction}>
      {children != null && children !== false && (
        <m.div
          key={stepKey}
          className={className}
          custom={direction}
          variants={stepVariants}
          initial='initial'
          animate='animate'
          exit='exit'
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}

export function StepItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <m.div className={className} variants={itemVariants}>
      {children}
    </m.div>
  );
}

const persistedHeights = new Map<string, number>();

export function AnimatedHeight({
  children,
  className,
  innerClassName,
  persistKey,
  continueFromPrevious = false,
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  persistKey?: string;
  continueFromPrevious?: boolean;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>(
    () => (continueFromPrevious && persistKey && persistedHeights.get(persistKey)) || 'auto',
  );
  const [animating, setAnimating] = useState(false);

  useLayoutEffect(() => {
    const element = innerRef.current;
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      const measured = entry.borderBoxSize?.[0]?.blockSize ?? element.offsetHeight;
      if (persistKey) persistedHeights.set(persistKey, measured);
      setHeight(measured);
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, [persistKey]);

  return (
    <m.div
      className={className}
      style={{ overflow: animating ? 'hidden' : 'visible' }}
      initial={false}
      animate={{ height }}
      transition={{ duration: 0.32, ease: authEase }}
      onAnimationStart={() => setAnimating(true)}
      onAnimationComplete={() => setAnimating(false)}
    >
      <div ref={innerRef} className={innerClassName}>
        {children}
      </div>
    </m.div>
  );
}

export function useShake<T extends HTMLElement = HTMLDivElement>() {
  const [scope, animate] = useAnimate<T>();
  const reduceMotion = useReducedMotion();

  const shake = useCallback(() => {
    if (reduceMotion || !scope.current) return;

    animate(scope.current, { x: [0, -10, 10, -7, 7, -3, 3, 0] }, { duration: 0.45, ease: 'easeInOut' });
  }, [animate, reduceMotion, scope]);

  return [scope, shake] as const;
}

function CollapsibleAlert({ children }: { children: ReactNode }) {
  return (
    <m.div
      className='overflow-hidden'
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.28, ease: authEase }}
    >
      <div className='pb-4'>{children}</div>
    </m.div>
  );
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
            transition={{ duration: 0.32, ease: authEase }}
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
