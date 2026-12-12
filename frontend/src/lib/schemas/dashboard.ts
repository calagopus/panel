import { z } from 'zod';
import { usernameSchema } from '@/lib/schemas/rules.ts';
import { nullableString } from '@/lib/serialization/transformers.ts';
import { getTranslations } from '@/providers/contexts/translationContext.ts';

export const dashboardAccountSchema = z.object({
  username: usernameSchema,
  nameFirst: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
  nameLast: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
  language: z.string(),
});

export const dashboardEmailSchema = z.object({
  email: z.email(),
  password: z.string().max(512),
});

export const dashboardPasswordSchema = z
  .object({
    currentPassword: z.string().max(512),
    newPassword: z.string().min(8).max(512),
    confirmNewPassword: z.string().min(8).max(512),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  });

export const dashboardTwoFactorEnableSchema = z.object({
  code: z.string().min(6).max(6),
  password: z.string().max(512),
});

export const dashboardTwoFactorDisableSchema = z.object({
  code: z.string().min(6).max(10),
  password: z.string().max(512),
});

export const dashboardEmailTwoFactorToggleSchema = z.object({
  password: z.string().max(512),
});

export const dashboardPasswordLoginSchema = z.object({
  password: z.string().max(512),
});

export const dashboardDeleteAccountSchema = z.object({
  password: z.string().max(512),
});

export const reauthPasswordSchema = (hasPassword: boolean | undefined) =>
  hasPassword
    ? z.string().min(1, getTranslations().t('common.form.passwordRequired', {})).max(512)
    : z.string().max(512);
