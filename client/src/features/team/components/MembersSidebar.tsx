import { Crown } from 'lucide-react';
import type { Team } from '../schemas/team';
import { useSession } from '@/features/auth/hooks/useAuth';
import { Avatar } from './Avatar';

function MemberItem({
  member,
  current,
  creator,
}: {
  member: Team['members'][number];
  current: boolean;
  creator: boolean;
}) {
  return (
    <li className="flex items-center gap-3">
      <Avatar name={member.display_name} current={current} />
      <span className="wrap-anywhere">
        {member.display_name}
        {current ? ' (You)' : ''}
      </span>
      {creator && (
        <span title="Team creator">
          <Crown size={16} aria-label="Team creator" />
        </span>
      )}
    </li>
  );
}

export function MembersSidebar({ team }: { team: Team }) {
  const { user } = useSession();
  return (
    <aside className="absolute inset-y-0 right-0 z-10 flex w-[85%] flex-col gap-5 border-l border-line bg-white p-6 shadow-lg md:w-[280px] lg:static lg:shrink-0 lg:shadow-none">
      <h2 className="font-semibold">Members</h2>
      <ul className="space-y-5 overflow-y-auto">
        {team.members.map(member => (
          <MemberItem
            key={member.id}
            member={member}
            current={member.id === user.id}
            creator={member.id === team.created_by}
          />
        ))}
      </ul>
    </aside>
  );
}
