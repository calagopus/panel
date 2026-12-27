'use client';

import { Eye, EyeOff } from 'lucide-react';
import * as React from 'react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group.tsx';
import { useControllableState } from '@/lib/hooks/use-controllable-state.ts';
import { cn } from '@/lib/utils.ts';

export interface PasswordStrength {
  score: number;
  label: string;
  hint?: string;
}

export type PasswordScorer = (value: string) => PasswordStrength;

const LABELS = ['weak', 'weak', 'fair', 'good', 'strong'];
const HINTS = [
  '8+ chars, mix character types',
  'Try a longer passphrase',
  'Add a number or symbol',
  'Nearly there, make it longer',
  'Strong',
];

export const defaultPasswordScorer: PasswordScorer = (value) => {
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  const score = Number(value.length >= 8) + Number(value.length >= 12) + Number(classes >= 2) + Number(classes >= 3);

  return { score, label: LABELS[score], hint: HINTS[score] };
};

interface Ctx {
  id: string;
  value: string;
  setValue: (v: string) => void;
  visible: boolean;
  setVisible: (v: boolean) => void;
  disabled?: boolean;
  strength: PasswordStrength;
}

const PasswordContext = React.createContext<Ctx | null>(null);

const usePasswordContext = () => {
  const ctx = React.useContext(PasswordContext);
  if (!ctx) {
    throw new Error('PasswordInput compound parts must be used inside <PasswordInput>');
  }

  return ctx;
};

export interface PasswordInputProps extends React.ComponentProps<'div'> {
  id?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  scorer?: PasswordScorer;
  children: React.ReactNode;
}

const PasswordInput = ({
  id,
  value: valueProp,
  defaultValue = '',
  onValueChange,
  disabled,
  scorer = defaultPasswordScorer,
  className,
  children,
  ...props
}: PasswordInputProps) => {
  const reactId = React.useId();
  const fieldId = id ?? reactId;

  const [value, setValue] = useControllableState({
    prop: valueProp,
    defaultProp: defaultValue,
    onChange: onValueChange,
  });

  const [visible, setVisible] = React.useState(false);

  const strength = scorer(value);

  const ctx: Ctx = { id: fieldId, value, setValue, visible, setVisible, disabled, strength };

  return (
    <PasswordContext.Provider value={ctx}>
      <div data-slot='password-input' className={cn('flex flex-col gap-2', className)} {...props}>
        {children}
      </div>
    </PasswordContext.Provider>
  );
};

interface PasswordInputFieldProps extends Omit<
  React.ComponentProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'id'
> {
  toggleLabel?: { show: string; hide: string };
}

/**
 * Defaults to `autoComplete="current-password"`; pass
 * `autoComplete="new-password"` for signup / change-password forms.
 */
const PasswordInputField = ({
  toggleLabel = { show: 'Show password', hide: 'Hide password' },
  className,
  ...props
}: PasswordInputFieldProps) => {
  const ctx = usePasswordContext();

  return (
    <InputGroup data-slot='password-input-field' data-disabled={ctx.disabled} className={className}>
      <InputGroupInput
        id={ctx.id}
        type={ctx.visible ? 'text' : 'password'}
        value={ctx.value}
        onChange={(e) => ctx.setValue(e.target.value)}
        disabled={ctx.disabled}
        autoComplete='current-password'
        {...props}
      />
      <InputGroupAddon align='inline-end'>
        <InputGroupButton
          type='button'
          size='icon-sm'
          aria-label={ctx.visible ? toggleLabel.hide : toggleLabel.show}
          aria-pressed={ctx.visible}
          disabled={ctx.disabled}
          onClick={() => ctx.setVisible(!ctx.visible)}
        >
          {ctx.visible ? <EyeOff /> : <Eye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
};

const STRENGTH_COLORS = ['bg-destructive', 'bg-destructive', 'bg-yellow-500', 'bg-primary', 'bg-green-500'];

interface PasswordInputStrengthProps extends React.ComponentProps<'div'> {
  /** Accessible name of the strength meter. */
  label?: string;
  /** Optional translated labels and hints indexed by the scorer's score. */
  labels?: readonly string[];
  hints?: readonly string[];
}

const PasswordInputStrength = ({
  label = 'Password strength',
  labels,
  hints,
  className,
  ...props
}: PasswordInputStrengthProps) => {
  const { value, strength } = usePasswordContext();
  const bar = STRENGTH_COLORS[strength.score] ?? STRENGTH_COLORS[0];
  const strengthLabel = labels?.[strength.score] ?? strength.label;
  const strengthHint = hints?.[strength.score] ?? strength.hint;

  return (
    <div data-slot='password-input-strength' className={cn('flex flex-col gap-1.5', className)} {...props}>
      <div
        role='meter'
        aria-label={label}
        aria-valuenow={strength.score}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuetext={strengthLabel}
        className='grid grid-cols-4 gap-1'
      >
        {[1, 2, 3, 4].map((tier) => (
          <span
            key={tier}
            className={cn(
              'h-1 rounded-sm bg-border transition-colors duration-200 ease-out',
              strength.score >= tier && bar,
            )}
          />
        ))}
      </div>
      {value && (
        <div aria-live='polite' className='flex items-center justify-between gap-2'>
          <span className='text-xs text-muted-foreground uppercase'>{strengthLabel}</span>
          {strengthHint && <span className='text-[11px] text-muted-foreground'>{strengthHint}</span>}
        </div>
      )}
    </div>
  );
};

export { PasswordInput, PasswordInputField, PasswordInputStrength };
