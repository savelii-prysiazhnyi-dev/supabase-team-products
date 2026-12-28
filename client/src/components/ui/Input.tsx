// Adapted from the Supabase UI React input primitive.
import { forwardRef } from 'react';
import type { ComponentProps } from 'react';

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(
  ({ type, className, ...props }, ref) => (
    <input type={type} className={className} ref={ref} {...props} />
  ),
);
Input.displayName = 'Input';
