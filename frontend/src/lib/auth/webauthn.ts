import { base64ToArrayBuffer } from '@/lib/serialization/transformers.ts';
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

export function prepareCredentialRequestOptions(options: CredentialRequestOptions): CredentialRequestOptions {
  if (!options.publicKey) {
    return options;
  }

  const publicKey = options.publicKey as PublicKeyCredentialRequestOptions;
  const processedPublicKey: PublicKeyCredentialRequestOptions = { ...publicKey };

  if (typeof publicKey.challenge === 'string') {
    processedPublicKey.challenge = base64ToArrayBuffer(publicKey.challenge);
  }

  if (publicKey.allowCredentials) {
    processedPublicKey.allowCredentials = publicKey.allowCredentials.map((credential) => {
      if (typeof credential.id === 'string') {
        return {
          ...credential,
          id: base64ToArrayBuffer(credential.id),
        };
      }
      return credential;
    });
  }

  return {
    ...options,
    publicKey: processedPublicKey,
  };
}
