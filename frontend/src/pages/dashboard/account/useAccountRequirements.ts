import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';

export default function useAccountRequirements() {
  const { user } = useAuth();
  const { availableAcceptedMethods, acceptedMethodsList } = useTwoFactorRequirement();

  const requireTwoFactorActivation = Boolean(user?.requireTwoFactor && !user?.twoFactorSatisfied);
  const requireEmailVerification = Boolean(user?.requireEmailVerification && !user?.emailVerified);
  const requireCredentialVerification = Boolean(
    user?.requireEmailVerificationForCredentials && !user?.emailVerified && !requireEmailVerification,
  );
  const frozen = Boolean(user?.frozen);

  return {
    user,
    availableAcceptedMethods,
    acceptedMethodsList,
    requireTwoFactorActivation,
    requireEmailVerification,
    requireCredentialVerification,
    frozen,
  };
}
