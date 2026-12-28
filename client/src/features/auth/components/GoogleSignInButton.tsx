import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { authApi } from '../api/authApi';

export function GoogleSignInButton({ disabled }: { disabled: boolean }) {
  const google = useMutation({ mutationFn: authApi.google });
  return (
    <>
      <div className="divider">or</div>
      <Button
        variant="secondary"
        disabled={disabled}
        pending={google.isPending}
        onClick={() => google.mutate()}
      >
        <span aria-hidden>G</span> Continue with Google
      </Button>
      {google.error && <p role="alert">{google.error.message}</p>}
    </>
  );
}
