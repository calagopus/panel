import { cn } from '@/lib/utils.ts';

interface TwoFactorSetupStepsProps {
  step: number;
  count?: number;
  labels: readonly string[];
  label: string;
  className?: string;
}

export default function TwoFactorSetupSteps({ step, count = 3, labels, label, className }: TwoFactorSetupStepsProps) {
  return (
    <ol data-slot='two-factor-setup-steps' aria-label={label} className={cn('flex items-center gap-2', className)}>
      {Array.from({ length: count }, (_, index) => {
        const state = index < step ? 'done' : index === step ? 'active' : 'todo';

        return (
          <li
            key={index}
            data-slot='two-factor-setup-step-dot'
            data-state={state}
            aria-current={state === 'active' ? 'step' : undefined}
            className='flex items-center gap-2'
          >
            <span
              className={cn(
                'block h-1.5 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none',
                state === 'active' ? 'w-6 bg-primary' : 'w-1.5',
                state === 'done' && 'bg-primary/50',
                state === 'todo' && 'bg-border',
              )}
            />
            <span className='sr-only'>{labels[index]}</span>
          </li>
        );
      })}
    </ol>
  );
}
