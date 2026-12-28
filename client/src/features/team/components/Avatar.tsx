import { cn } from '@/lib/utils';
export function Avatar({
  name,
  current = false,
}: {
  name: string;
  current?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-xs',
        current && 'bg-ink text-white',
      )}
    >
      {initials}
    </span>
  );
}
