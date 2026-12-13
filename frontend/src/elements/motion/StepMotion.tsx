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

const loadMotionFeatures = () => import('@/lib/motionFeatures.ts').then((module) => module.default);

export const stepEase: Easing = [0.22, 1, 0.36, 1];

export function StepMotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion='user'>{children}</MotionConfig>
    </LazyMotion>
  );
}

export type StepDirection = -1 | 0 | 1;

export function useStepDirection<T extends string>(order: readonly T[], view: T, initialDirection: StepDirection = 0) {
  const [previous, setPrevious] = useState(view);
  const [direction, setDirection] = useState<StepDirection>(initialDirection);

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
    transition: { duration: 0.28, ease: stepEase, staggerChildren: 0.035, delayChildren: 0.03 },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -28,
    transition: { duration: 0.14, ease: 'easeIn' },
  }),
};

const itemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: stepEase } },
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
      transition={{ duration: 0.32, ease: stepEase }}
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

export function CollapsibleAlert({ children }: { children: ReactNode }) {
  return (
    <m.div
      className='overflow-hidden'
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.28, ease: stepEase }}
    >
      <div className='pb-4'>{children}</div>
    </m.div>
  );
}
