import { UseFormInput, useForm } from '@mantine/form';
import { deepmerge } from 'deepmerge-ts';
import { useMemo, useState } from 'react';
import type { ExtendableSchema, FormId } from '@/elements/form-engine/index.ts';
import { httpErrorToHuman, isCancelledError } from '@/api/axios.ts';
import { resolveFormValidation, schemaFormOptions, tagFormId } from '@/elements/form-engine/useFormEngine.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useToast } from '@/providers/ToastProvider.tsx';

export interface UseAsyncFormOptions<T extends Record<string, unknown>> extends UseFormInput<T> {
  formId?: FormId;
  schema?: ExtendableSchema;
  onSubmit: (values: T) => Promise<void> | void;
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}

export function useAsyncForm<T extends Record<string, unknown>>({
  formId,
  schema,
  onSubmit,
  onSuccess,
  onError,
  ...formInput
}: UseAsyncFormOptions<T>) {
  const { addToast } = useToast();

  const resolved = useMemo(
    () => (formId ? resolveFormValidation<T>(formId, schema) : { initialValues: {}, ...schemaFormOptions<T>(schema) }),
    [formId, schema],
  );

  const form = useForm<T>({
    ...liveValidation,
    ...formInput,
    initialValues: formInput.initialValues
      ? (deepmerge(formInput.initialValues, resolved.initialValues) as T)
      : undefined,
    validate: resolved.validate ?? formInput.validate,
    transformValues: resolved.transformValues ?? formInput.transformValues,
  });
  if (formId) tagFormId(form, formId, resolved.validate);

  const [loading, setLoading] = useState(false);

  const handleSubmit = form.onSubmit(async (values) => {
    setLoading(true);
    try {
      await onSubmit(values);
      onSuccess?.();
    } catch (e) {
      if (onError) {
        onError(e);
      } else if (!isCancelledError(e)) {
        addToast(httpErrorToHuman(e), 'error');
      }
    }
    setLoading(false);
  });

  return { form, handleSubmit, loading, setLoading, isDirty: form.isDirty() };
}
