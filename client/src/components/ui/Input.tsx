import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'mt-2 h-10 w-full rounded-md border border-field px-3 font-normal aria-invalid:border-red-600',
        className,
      )}
      {...props}
    />
  );
}
