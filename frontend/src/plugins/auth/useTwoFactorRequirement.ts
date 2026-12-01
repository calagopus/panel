import { z } from 'zod';
import { isTwoFactorMethodAvailable } from '@/lib/auth/twoFactor.ts';
import { twoFactorMethodLabelMapping } from '@/lib/enums.ts';
import { twoFactorMethod } from '@/lib/schemas/user.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

type TwoFactorMethod = z.infer<typeof twoFactorMethod>;

const methodLabel = (method: TwoFactorMethod) => twoFactorMethodLabelMapping[method]();

export function useTwoFactorRequirement() {
  const { user } = useAuth();
  const settings = useGlobalStore((state) => state.settings);

  const isAccepted = (method: TwoFactorMethod) => settings.app.twoFactorAcceptedMethods.includes(method);

  const availableAcceptedMethods = settings.app.twoFactorAcceptedMethods.filter((method) =>
    isTwoFactorMethodAvailable(method, {
      webauthnEnabled: settings.webauthn.enabled,
      emailTwoFactorEnabled: settings.app.emailTwoFactorEnabled,
    }),
  );

  const acceptedMethodsList = availableAcceptedMethods.map((method) => `**${methodLabel(method)}**`).join(', ');

  const isLastAcceptedMethod = (method: TwoFactorMethod) =>
    Boolean(user?.requireTwoFactor) &&
    isAccepted(method) &&
    !user!.twoFactorMethods.some((m) => m !== method && isAccepted(m));

  return { methodLabel, isAccepted, isLastAcceptedMethod, availableAcceptedMethods, acceptedMethodsList };
}
