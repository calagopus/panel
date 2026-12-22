import { NumberInput as MantineNumberInput, NumberInputProps as MantineNumberInputProps } from '@mantine/core';
import { forwardRef, useState } from 'react';
import { makeComponentHookable } from 'shared';

export interface NumberInputProps extends MantineNumberInputProps {
  /** For callers that ignore `''`: an input left empty shows the current `value` again on blur. */
  restoreOnEmptyBlur?: boolean;
}

const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  ({ className, restoreOnEmptyBlur, onBlur, ...rest }, ref) => {
    const [remountKey, setRemountKey] = useState(0);

    return (
      <MantineNumberInput
        key={remountKey}
        ref={ref}
        className={className}
        placeholder={typeof rest.label === 'string' ? rest.label : undefined}
        onBlur={(e) => {
          if (restoreOnEmptyBlur && e.currentTarget.value === '') setRemountKey((k) => k + 1);
          onBlur?.(e);
        }}
        {...rest}
      />
    );
  },
);

export default makeComponentHookable(NumberInput);
