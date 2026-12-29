import type { Tables } from '@/types/database';

export type Team = Pick<
  Tables<'teams'>,
  'id' | 'name' | 'created_by' | 'invite_code'
> & {
  members: Pick<Tables<'profiles'>, 'id' | 'display_name'>[];
};
