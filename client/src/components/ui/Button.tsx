import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Spinner } from './Spinner';

const styles = cva(
  'inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        primary:
          'w-full min-h-[42px] rounded-md bg-ink text-white hover:bg-neutral-800',
        secondary:
          'w-full min-h-[42px] rounded-md border border-field hover:bg-neutral-50',
        plain: 'hover:underline',
        icon: 'p-2 rounded-md hover:bg-neutral-100',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
);
type Props = ComponentProps<'button'> &
  VariantProps<typeof styles> & { pending?: boolean };
export function Button({
  variant,
  pending,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={cn(styles({ variant }), className)}
      disabled={pending || disabled}
      aria-busy={pending}
      {...props}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
}
