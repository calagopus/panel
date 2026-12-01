import { AnimatePresence, LazyMotion, m, MotionConfig, useReducedMotion } from 'motion/react';
import { ReactNode } from 'react';
import { makeComponentHookable } from 'shared';
import Text from '@/elements/typography/Text.tsx';

const loadMotionFeatures = () => import('@/lib/motionFeatures.ts').then((module) => module.default);

export type PasskeyAnimationState = 'idle' | 'waiting' | 'verifying' | 'success' | 'error';

export const PASSKEY_SUCCESS_DURATION = 1200;
export const PASSKEY_ERROR_DURATION = 1100;

export const waitForPasskeyAnimation = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const stateColors: Record<PasskeyAnimationState, string> = {
  idle: 'var(--mantine-primary-color-filled)',
  waiting: 'var(--mantine-primary-color-filled)',
  verifying: 'var(--mantine-primary-color-filled)',
  success: 'var(--mantine-color-green-filled)',
  error: 'var(--mantine-color-red-filled)',
};

const keyPaths = [
  'M16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1 -4.069 0l-.301 -.301l-6.558 6.558a2 2 0 0 1 -1.239 .578l-.175 .008h-1.172a1 1 0 0 1 -.993 -.883l-.007 -.117v-1.172a2 2 0 0 1 .467 -1.284l.119 -.13l.414 -.414h2v-2h2v-2l2.144 -2.144l-.301 -.301a2.877 2.877 0 0 1 0 -4.069l2.643 -2.643a2.877 2.877 0 0 1 4.069 0z',
  'M15 9h.01',
];

const particleCount = 12;

function KeyIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth={1.6}
      strokeLinecap='round'
      strokeLinejoin='round'
      className={className}
      aria-hidden
    >
      {keyPaths.map((d, i) => (
        <m.path
          key={d}
          d={d}
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.7, delay: i * 0.4, ease: 'easeOut' }}
        />
      ))}
    </svg>
  );
}

function ResultGlyph({ type }: { type: 'success' | 'error' }) {
  const paths = type === 'success' ? ['M5 12.5l4.5 4.5L19 7.5'] : ['M7 7l10 10', 'M17 7L7 17'];

  return (
    <m.svg
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth={2.6}
      strokeLinecap='round'
      strokeLinejoin='round'
      className='absolute inset-0 size-full text-white'
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.6, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      aria-hidden
    >
      {paths.map((d, i) => (
        <m.path
          key={d}
          d={d}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: 0.15 + i * 0.12, ease: 'easeOut' }}
        />
      ))}
    </m.svg>
  );
}

interface PasskeyAnimationProps {
  state: PasskeyAnimationState;
  title?: ReactNode;
  description?: ReactNode;
  size?: number;
}

function PasskeyAnimation({ state, title, description, size = 112 }: PasskeyAnimationProps) {
  const reduceMotion = useReducedMotion();
  const iconSize = Math.round(size * 0.5);
  const spinnerSize = size + 16;

  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion='user'>
        <div className='flex flex-col items-center gap-4 py-2 text-center' role='status' aria-live='polite'>
          <m.div
            className='relative flex items-center justify-center'
            style={{ width: size, height: size, color: stateColors[state], transition: 'color 300ms ease' }}
            animate={state === 'error' ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
          >
            <AnimatePresence>
              {state === 'idle' && !reduceMotion && (
                <m.span
                  key='halo'
                  className='pointer-events-none absolute -inset-3 rounded-full'
                  style={{
                    background:
                      'radial-gradient(circle closest-side, color-mix(in srgb, currentColor 45%, transparent) 65%, transparent 100%)',
                    willChange: 'transform, opacity',
                  }}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: [0.4, 1, 0.4], scale: [0.96, 1.06, 0.96] }}
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}

              {state === 'waiting' && !reduceMotion && (
                <m.span
                  key='ripple'
                  className='pointer-events-none absolute inset-0 rounded-full border border-current'
                  initial={{ scale: 1, opacity: 0 }}
                  animate={{ scale: [1, 1.55], opacity: [0.35, 0] }}
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                />
              )}

              {state === 'success' && !reduceMotion && (
                <m.span
                  key='shockwave'
                  className='pointer-events-none absolute inset-0 rounded-full border-2 border-current'
                  initial={{ scale: 1, opacity: 0.7 }}
                  animate={{ scale: 2, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              )}

              {state === 'success' &&
                !reduceMotion &&
                Array.from({ length: particleCount }, (_, i) => {
                  const angle = (i / particleCount) * Math.PI * 2;
                  const distance = size * (i % 2 === 0 ? 0.85 : 0.7);

                  return (
                    <m.span
                      key={`particle-${i}`}
                      className='pointer-events-none absolute left-1/2 top-1/2 -ml-1 -mt-1 size-2 rounded-full'
                      style={{
                        backgroundColor: i % 3 === 0 ? 'var(--mantine-primary-color-filled)' : 'currentColor',
                      }}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                      animate={{
                        x: Math.cos(angle) * distance,
                        y: Math.sin(angle) * distance,
                        scale: [0, 1.2, 0.4],
                        opacity: [1, 1, 0],
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.75, delay: 0.1, ease: 'easeOut' }}
                    />
                  );
                })}

              {state === 'verifying' && (
                <m.svg
                  key='spinner'
                  viewBox='0 0 100 100'
                  className='pointer-events-none absolute'
                  style={{
                    width: spinnerSize,
                    height: spinnerSize,
                    left: (size - spinnerSize) / 2,
                    top: (size - spinnerSize) / 2,
                  }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, rotate: 360 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    opacity: { duration: 0.2 },
                    rotate: { duration: 1, repeat: Infinity, ease: 'linear' },
                  }}
                  aria-hidden
                >
                  <circle
                    cx='50'
                    cy='50'
                    r='47'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='3'
                    strokeLinecap='round'
                    strokeDasharray='70 226'
                  />
                </m.svg>
              )}
            </AnimatePresence>

            <m.div
              className='absolute inset-0 rounded-full border-2 border-current'
              style={{ backgroundColor: 'color-mix(in srgb, currentColor 12%, transparent)', willChange: 'transform' }}
              animate={state === 'success' ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />

            <AnimatePresence>
              {(state === 'success' || state === 'error') && (
                <m.div
                  key='fill'
                  className='absolute inset-0 rounded-full bg-current'
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                />
              )}
            </AnimatePresence>

            <div className='relative' style={{ width: iconSize, height: iconSize }}>
              <AnimatePresence initial={false}>
                {state === 'success' || state === 'error' ? (
                  <ResultGlyph key={state} type={state} />
                ) : (
                  <m.div
                    key='key'
                    className='absolute inset-0'
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.4 }}
                    transition={{ duration: 0.25 }}
                  >
                    <m.div
                      className='size-full'
                      animate={state === 'waiting' && !reduceMotion ? { rotate: [0, -12, 0] } : { rotate: 0 }}
                      transition={
                        state === 'waiting'
                          ? { duration: 1.2, repeat: Infinity, repeatDelay: 0.8, ease: 'easeInOut' }
                          : { duration: 0.3 }
                      }
                    >
                      <KeyIcon className='size-full' />
                    </m.div>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          </m.div>

          {(title || description) && (
            <div className='min-h-12'>
              <AnimatePresence mode='wait' initial={false}>
                <m.div
                  key={state}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  {title && <Text fw={600}>{title}</Text>}
                  {description && (
                    <Text size='sm' c='dimmed'>
                      {description}
                    </Text>
                  )}
                </m.div>
              </AnimatePresence>
            </div>
          )}
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

export default makeComponentHookable(PasskeyAnimation);
