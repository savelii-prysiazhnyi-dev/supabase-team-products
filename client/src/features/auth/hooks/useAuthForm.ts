import { useForm, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';

// Adapted from the Supabase UI React password-based auth block.
export function useAuthForm<T extends FieldValues>(
  schema: z.ZodType<T, T>,
  submit: (values: T) => Promise<void>,
) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
    control,
  } = useForm<T>({ resolver: zodResolver(schema) });
  const onSubmit = handleSubmit(async values => {
    try {
      await submit(values);
    } catch (error) {
      setError('root', {
        message:
          error instanceof Error ? error.message : 'Request failed. Try again.',
      });
    }
  });
  return { register, onSubmit, errors, isSubmitting, control };
}
