import { z } from 'zod';
import type { Team } from '../types/team';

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
