import { faFingerprint } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import Button, { type ButtonProps } from '@/elements/buttons/Button.tsx';
import { useCustomIcon } from '@/lib/icons.ts';
import { oAuthProviderSchema } from '@/lib/schemas/generic.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export const isGitHubOAuthProvider = (provider: { name: string; icon: string | null }) =>
  provider.name.toLowerCase() === 'github' || provider.icon?.toLowerCase().includes('github') === true;

interface OAuthProviderButtonProps {
  oAuthProvider: z.infer<typeof oAuthProviderSchema>;
  href?: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  variant?: ButtonProps['variant'];
}

export default function OAuthProviderButton({
  oAuthProvider,
  href,
  label,
  className,
  disabled,
  variant = 'filled',
}: OAuthProviderButtonProps) {
  const { t } = useTranslations();
  const icon = useCustomIcon(oAuthProvider.icon, faFingerprint);

  return (
    <Button
      leftSection={<FontAwesomeIcon icon={icon} />}
      size='md'
      fullWidth
      className={className}
      disabled={disabled}
      variant={variant}
      data-slot='oauth-provider'
      onClick={() => {
        window.location.href = href ?? `/api/auth/oauth/redirect/${oAuthProvider.uuid}`;
      }}
    >
      {label ?? t('pages.auth.button.loginWith', { name: oAuthProvider.name })}
    </Button>
  );
}
