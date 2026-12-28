import { expect, it } from 'vitest';
import {
  joinTeamSchema,
  createTeamSchema,
  membershipSchema,
  assignedSchema,
} from './team';

it('normalizes names and codes without truncating invalid codes', () => {
  expect(
    joinTeamSchema.parse({ displayName: '  Олена ', inviteCode: ' abc123 ' }),
  ).toEqual({ displayName: 'Олена', inviteCode: 'ABC123' });
  expect(
    joinTeamSchema.safeParse({ displayName: 'Bob', inviteCode: 'abc1234' })
      .success,
  ).toBe(false);
  expect(
    createTeamSchema.safeParse({
      displayName: '😀'.repeat(50),
      teamName: 'Studio',
    }).success,
  ).toBe(true);
});
it('requires explicit null membership and an assigned team after writes', () => {
  const unassigned = { displayName: null, team: null };
  expect(membershipSchema.parse(unassigned)).toEqual(unassigned);
  expect(membershipSchema.safeParse({ displayName: null }).success).toBe(false);
  expect(assignedSchema.safeParse(unassigned).success).toBe(false);
});
