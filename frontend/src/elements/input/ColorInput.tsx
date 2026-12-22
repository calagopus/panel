import { ColorInputProps, ColorInput as MantineColorInput } from '@mantine/core';
import { forwardRef } from 'react';
import { makeComponentHookable } from 'shared';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const ColorInput = forwardRef<HTMLInputElement, ColorInputProps>(
  ({ className, value, defaultValue, eyeDropperButtonProps, ...rest }, ref) => {
    const { t } = useTranslations();

    return (
      <MantineColorInput
        ref={ref}
        className={className}
        // null crashes Mantine's color parser
        value={value === null ? '' : value}
        defaultValue={defaultValue === null ? '' : defaultValue}
        placeholder={typeof rest.label === 'string' ? rest.label : undefined}
        eyeDropperButtonProps={{
          'aria-label': t('common.elements.colorInput.eyeDropper', {}),
          ...eyeDropperButtonProps,
        }}
        {...rest}
      />
    );
  },
);

export default makeComponentHookable(ColorInput);
