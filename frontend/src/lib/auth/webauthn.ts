import { getTranslations } from '@/providers/TranslationProvider.tsx';

export function webauthnErrorMessage(error: DOMException): string | null {
  const { t } = getTranslations();

  switch (error.name) {
    case 'InvalidStateError':
      return t('pages.auth.login.passkey.error.invalidState', {});
    case 'NotSupportedError':
      return t('pages.auth.login.passkey.error.notSupportedType', {});
    case 'SecurityError':
      return t('pages.auth.login.passkey.error.securityError', {});
    case 'UnknownError':
      return t('pages.auth.login.passkey.error.authenticatorError', {});
    case 'ConstraintError':
      return t('pages.auth.login.passkey.error.constraintError', {});
    default:
      return null;
  }
}
