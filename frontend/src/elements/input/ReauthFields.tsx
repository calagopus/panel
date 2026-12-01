import { GetInputPropsReturnType } from '@mantine/form';
import HiddenUsernameInput from '@/elements/input/HiddenUsernameInput.tsx';
import PasswordInput from '@/elements/input/PasswordInput.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface ReauthFieldsProps {
  inputProps: GetInputPropsReturnType;
  label?: string;
  alwaysShowPassword?: boolean;
}

export default function ReauthFields({ inputProps, label, alwaysShowPassword = false }: ReauthFieldsProps) {
  const { t } = useTranslations();
  const { user } = useAuth();

  return (
    <>
      <HiddenUsernameInput username={user?.username ?? ''} />

      {(alwaysShowPassword || user?.hasPassword) && (
        <PasswordInput
          withAsterisk
          label={label ?? t('common.form.password', {})}
          autoComplete='current-password'
          {...inputProps}
        />
      )}
    </>
  );
}
