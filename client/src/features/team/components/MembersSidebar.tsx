import crown from './Crown.svg';
import type { Team } from '../types/team';
import { useSession } from '@/features/auth/hooks/useAuth';
import { Avatar } from '@/components/ui/Avatar';

const byName = new Intl.Collator(undefined, { sensitivity: 'accent' });

function MemberItem({
  member,
  current,
  creator,
  online,
}: {
  member: Team['members'][number];
  current: boolean;
  creator: boolean;
  online?: boolean;
}) {
  return (
    <li className="flex items-center gap-3">
      <span className="relative shrink-0">
        <Avatar name={member.display_name} current={current} />
        {online !== undefined && (
          <span
            role="img"
            aria-label={online ? 'Online' : 'Offline'}
            className={
              'absolute right-0 bottom-0 size-3 rounded-full border-2 border-white ' +
              (online ? 'bg-[#22c55e]' : 'bg-[#a3a3a3]')
            }
          />
        )}
      </span>
      <span className="wrap-anywhere">
        {member.display_name}
        {current ? ' (You)' : ''}
      </span>
      {creator && (
        <span title="Team creator">
          <img src={crown} alt="Team creator" />
        </span>
      )}
    </li>
  );
}

export function MembersSidebar({
  team,
  online,
}: {
  team: Team;
  online?: Set<string>;
}) {
  const { user } = useSession();
  function group(id: string) {
    if (id === team.created_by) return 0;
    return online?.has(id) ? 1 : 2;
  }
  return (
    <aside className="absolute inset-y-0 right-0 z-10 flex w-[85%] flex-col gap-5 border-l border-line bg-white p-6 shadow-lg md:w-[280px] lg:static lg:shrink-0 lg:shadow-none">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Members</h2>
        <span role="status" className="text-[13px] text-neutral-500">
          {online ? online.size + ' online' : 'Reconnecting…'}
        </span>
      </div>
      <ul className="min-h-0 flex-1 space-y-5 overflow-y-auto">
        {[...team.members]
          .sort(
            (a, b) =>
              group(a.id) - group(b.id) ||
              byName.compare(a.display_name, b.display_name),
          )
          .map(member => (
            <MemberItem
              key={member.id}
              member={member}
              online={online?.has(member.id)}
              current={member.id === user.id}
              creator={member.id === team.created_by}
            />
          ))}
      </ul>
    </aside>
  );
}
