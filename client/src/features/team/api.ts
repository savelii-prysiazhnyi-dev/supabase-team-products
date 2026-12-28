import type { Session } from '@supabase/supabase-js';

import type { Database } from '../../../../supabase/functions/_shared/database.types';
type Team = Database['public']['Tables']['teams']['Row'];
type Profile = Database['public']['Tables']['profiles']['Row'];
export type Membership = {
  displayName: Profile['display_name'] | null;
  team:
    | null
    | (Pick<Team, 'id' | 'name' | 'created_by' | 'invite_code'> & {
        members: Pick<Profile, 'id' | 'display_name'>[];
      });
};
export async function teamRequest(
  session: Session,
  path = '',
  body?: object,
  signal?: AbortSignal,
): Promise<Membership> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api/team${path}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    },
  );
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Unable to load your team. Try again.');
  }
  return response.json();
}
