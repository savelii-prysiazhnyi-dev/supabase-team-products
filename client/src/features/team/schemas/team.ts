import { z } from 'zod';
import type { Database } from '../../../../../supabase/functions/_shared/database.types';

const name = z
  .string()
  .trim()
  .min(1, 'Enter a name.')
  .refine(value => [...value].length <= 50, 'Use at most 50 characters.');
const code = z
  .string()
  .regex(/^[A-Z0-9]{6}$/, 'Enter a six-character invite code.');
export const createTeamSchema = z.object({ displayName: name, teamName: name });
export const joinTeamSchema = z.object({
  displayName: name,
  inviteCode: z.string().trim().toUpperCase().pipe(code),
});
export type CreateTeam = z.infer<typeof createTeamSchema>;
export type JoinTeam = z.infer<typeof joinTeamSchema>;

type Tables = Database['public']['Tables'];
export type Team = Pick<
  Tables['teams']['Row'],
  'id' | 'name' | 'created_by' | 'invite_code'
> & {
  members: Pick<Tables['profiles']['Row'], 'id' | 'display_name'>[];
};

const teamSchema = z.object({
  id: z.uuid(),
  name,
  created_by: z.uuid(),
  invite_code: code,
  members: z.array(z.object({ id: z.uuid(), display_name: name })),
}) satisfies z.ZodType<Team>;

export const assignedSchema = z.object({ displayName: name, team: teamSchema });
export const membershipSchema = z.union([
  assignedSchema,
  z.object({ displayName: name.nullable(), team: z.null() }),
]);
export type Membership = z.infer<typeof membershipSchema>;
