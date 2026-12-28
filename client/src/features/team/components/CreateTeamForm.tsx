import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { useSession } from '@/features/auth/hooks/useAuth';
import { useAssignTeam } from '../hooks/useMembership';
import { createTeamSchema } from '../schemas/team';

export function CreateTeamForm({
  displayName,
  switchMode,
}: {
  displayName: string;
  switchMode: (name: string) => void;
}) {
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { displayName, teamName: '' },
  });
  const mutation = useAssignTeam(useSession());
  return (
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
      <Field
        className="rounded-none"
        label="Team name"
        {...register('teamName')}
        error={errors.teamName?.message}
      />
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
      <Button
        className="rounded-none"
        type="submit"
        pending={mutation.isPending}
      >
        Create team
      </Button>
      <Button
        variant="plain"
        disabled={mutation.isPending}
        onClick={() => switchMode(getValues('displayName'))}
      >
        Join an existing team
      </Button>
    </form>
  );
}
