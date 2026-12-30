import { z } from 'zod';
import { getTranslations } from '@/providers/TranslationProvider.tsx';

export type FieldErrors = (path: string, exact?: boolean) => string | undefined;

export const noErrors: FieldErrors = () => undefined;

const describeIssue = (issue: z.core.$ZodIssue) =>
  issue.code === 'too_small' && issue.minimum === 1 && (issue.origin === 'string' || issue.origin === 'array')
    ? getTranslations().t('pages.server.schedules.form.required', {})
    : issue.message;

export function fieldErrors(error: z.ZodError | undefined): FieldErrors {
  if (!error) return noErrors;

  const issues = error.issues.map((issue) => ({ path: issue.path.join('.'), message: describeIssue(issue) }));

  return (path, exact = false) =>
    issues.find((issue) => issue.path === path || (!exact && issue.path.startsWith(`${path}.`)))?.message;
}

export function nestErrors(errors: FieldErrors, prefix: string): FieldErrors {
  return (path, exact) => errors(`${prefix}.${path}`, exact);
}
