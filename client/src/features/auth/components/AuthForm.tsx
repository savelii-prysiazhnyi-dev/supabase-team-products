import type { ReactNode, FormEventHandler } from 'react';
import { Button } from '@/components/ui/Button';
import { GoogleSignInButton } from './GoogleSignInButton';

type Props = {
  children: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  error?: string;
  submit: string;
  google?: boolean;
  footer?: ReactNode;
};
export function AuthForm({
  children,
  onSubmit,
  pending,
  error,
  submit,
  google,
  footer,
}: Props) {
  return (
    <>
      <form noValidate onSubmit={onSubmit} className="grid gap-5">
        {children}
        {error && <p role="alert">{error}</p>}
        <Button type="submit" pending={pending}>
          {submit}
        </Button>
      </form>
      {google && <GoogleSignInButton disabled={pending} />}
      {footer && <p className="mt-6 text-center">{footer}</p>}
    </>
  );
}
