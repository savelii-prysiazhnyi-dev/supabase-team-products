import { ChevronDown } from 'lucide-react';
import { useSession } from '@/features/auth/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';

export function AccountMenu({
  name,
  onSignOut,
}: {
  name: string;
  onSignOut: () => void;
}) {
  const { user } = useSession();
  return (
    <details className="relative ml-auto shrink-0">
      <summary
        aria-label="Account"
        className="flex items-center gap-2 list-none"
      >
        <Avatar name={name} current />
        <span className="hidden md:block max-w-36 truncate">{name}</span>
        <ChevronDown size={14} />
      </summary>
      <div className="absolute z-20 top-full right-0 mt-2 w-60 max-w-[70vw] wrap-anywhere rounded-lg border border-line bg-white p-4 shadow-lg">
        <b>{name}</b>
        <p>{user.email}</p>
        <Button
          variant="secondary"
          className="mt-4 min-h-9"
          onClick={onSignOut}
        >
          Sign out
        </Button>
      </div>
    </details>
  );
}
