import { faKey } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { TextInputProps } from '@mantine/core';
import TextInput from '@/elements/input/TextInput.tsx';

export default function RecoveryCodeInput(props: TextInputProps) {
  return <TextInput autoComplete='off' leftSection={<FontAwesomeIcon icon={faKey} />} size='md' autoFocus {...props} />;
}
