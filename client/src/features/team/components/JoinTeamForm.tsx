import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { useSession } from '@/features/auth/hooks/useAuth';
import { useAssignTeam } from '../hooks/useMembership';
import { joinTeamSchema } from '../schemas/team';
import { InviteCodeInput } from './InviteCodeInput';

export function JoinTeamForm({
  displayName,
  switchMode,
}: {
  displayName: string;
  switchMode: (name: string) => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(joinTeamSchema),
    defaultValues: { displayName, inviteCode: '' },
  });
  const mutation = useAssignTeam(useSession());
  const error = errors.inviteCode?.message ?? mutation.error?.message;
  return (
    <>
      <form
        className="grid gap-5"
        onSubmit={handleSubmit(input => mutation.mutate(input))}
      >
        <Field
          className="rounded-none"
          label="Display name"
          {...register('displayName')}
          error={errors.displayName?.message}
        />
        <Controller
          name="inviteCode"
          control={control}
          render={({ field }) => (
            <InviteCodeInput
              field={{
                ...field,
                onChange: value => {
                  if (mutation.error) mutation.reset();
                  field.onChange(value);
                },
              }}
              pending={mutation.isPending}
              invalid={!!error}
            />
          )}
        />
        {error && <p role="alert">{error}</p>}
      </form>
      <div className="divider">or</div>
      <Button
        className="rounded-none"
        disabled={mutation.isPending}
        onClick={() => switchMode(getValues('displayName'))}
      >
        Create a team
      </Button>
    </>
  );
}
