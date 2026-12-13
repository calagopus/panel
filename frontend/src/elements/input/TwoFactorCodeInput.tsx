import { PinInputProps } from '@mantine/core';
import PinInput from '@/elements/input/PinInput.tsx';
import Center from '@/elements/layout/Center.tsx';

export default function TwoFactorCodeInput(props: PinInputProps) {
  return (
    <Center>
      <PinInput length={6} placeholder='0' size='md' type='number' oneTimeCode autoFocus {...props} />
    </Center>
  );
}
