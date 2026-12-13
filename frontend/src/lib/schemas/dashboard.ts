import { z } from 'zod';
import { usernameSchema } from '@/lib/schemas/rules.ts';
import { nullableString } from '@/lib/serialization/transformers.ts';

export const dashboardAccountSchema = z.object({
  username: usernameSchema,
  nameFirst: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
  nameLast: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
  language: z.string(),
});

export const dashboardEmailSchema = z.object({
  email: z.email(),
});

export const dashboardPasswordSchema = z
  .object({
    newPassword: z.string().min(8).max(512),
    confirmNewPassword: z.string().min(8).max(512),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  });

export const dashboardTwoFactorEnableSchema = z.object({
  code: z.string().min(6).max(6),
});
