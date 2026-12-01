import { MotionGlobalConfig } from 'motion/react';
import { useLayoutEffect } from 'react';
import { z } from 'zod';
import { getUserSetting, useUserSetting } from '@/lib/userSettings.ts';

export const ANIMATIONS_KEY = 'app::animations';

const animationsSchema = z.boolean();

export function useAnimations() {
  return useUserSetting(ANIMATIONS_KEY, animationsSchema, true);
}

export function getAnimations(): boolean {
  return getUserSetting(ANIMATIONS_KEY, animationsSchema, true);
}

export function useApplyAnimationPreference() {
  const [enabled] = useAnimations();

  useLayoutEffect(() => {
    MotionGlobalConfig.skipAnimations = !enabled;
    document.documentElement.dataset.animations = enabled ? 'on' : 'off';
  }, [enabled]);
}
