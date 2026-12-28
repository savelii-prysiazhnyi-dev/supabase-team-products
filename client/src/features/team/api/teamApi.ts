import type { Session } from '@supabase/supabase-js';
import { request } from '@/lib/api';
import {
  assignedSchema,
  membershipSchema,
  type CreateTeam,
  type JoinTeam,
} from '../schemas/team';

export const teamApi = {
  getMembership: (session: Session, signal: AbortSignal) =>
    request(session, '/team', membershipSchema, { signal }),
  createTeam: (session: Session, body: CreateTeam, signal: AbortSignal) =>
    request(session, '/team/create', assignedSchema, { body, signal }),
  joinTeam: (session: Session, body: JoinTeam, signal: AbortSignal) =>
    request(session, '/team/join', assignedSchema, { body, signal }),
};
