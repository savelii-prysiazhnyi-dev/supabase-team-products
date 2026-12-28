// Adapted from the Supabase UI React label primitive.
import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef, ElementRef } from 'react';
import { Label as LabelPrimitive } from 'radix-ui';

export const Label = forwardRef<
  ElementRef<typeof LabelPrimitive.Root>,
  ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>((props, ref) => <LabelPrimitive.Root ref={ref} {...props} />);
Label.displayName = 'Label';
