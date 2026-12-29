import { useCallback, useState, type ReactNode } from 'react';
import { useOutletContext } from 'react-router';
import { Dialog, Popover } from 'radix-ui';
import { Button } from '@/components/ui/Button';
import { useDebounce } from '@/hooks/useDebounce';
import { Avatar } from '@/components/ui/Avatar';
import type { Team } from '@/features/team/types/team';
import { defaultStatus, statuses } from '../schemas/catalog';
import type { CatalogParams, ChangeCatalog } from '../types/catalog';
import { DateRange } from './DateRange';
import calendar from '../icons/Calendar.svg';
import down from '../icons/ChevronDown1.svg';
import search from '../icons/Search.svg';
import filter from '../icons/ListFilter.svg';

type Props = {
  filters: CatalogParams;
  change: ChangeCatalog;
  reset: () => void;
};
function Picker({
  label,
  children,
  icon = down,
}: {
  label: string;
  children: ReactNode;
  icon?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          variant="secondary"
          className="min-h-12 min-w-[150px] px-4 md:min-h-9 md:w-auto"
        >
          <img src={icon} alt="" />
          <span className="max-w-48 truncate">{label}</span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          collisionPadding={10}
          className="z-50 max-h-[min(75dvh,420px)] min-w-48 overflow-y-auto rounded-lg border border-line bg-white p-3 shadow-lg"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
function Choices({ filters, change, reset }: Props) {
  const { members } = useOutletContext<Team>();
  const [term, setTerm] = useState('');
  const selected = filters.status.split(',');
  const name = members.find(m => m.id === filters.creator)?.display_name;
  return (
    <>
      <Picker label={'Status · ' + selected.length}>
        {statuses.map(status => (
          <label
            key={status}
            className="flex items-center gap-3 rounded-md p-2 capitalize hover:bg-neutral-50"
          >
            <input
              type="checkbox"
              className="size-4 accent-black"
              checked={selected.includes(status)}
              disabled={selected.length === 1 && selected[0] === status}
              onChange={() =>
                change({
                  status: statuses
                    .filter(s =>
                      s === status
                        ? !selected.includes(s)
                        : selected.includes(s),
                    )
                    .join(','),
                })
              }
            />
            <span
              className={
                'size-2 rounded-full ' +
                {
                  draft: 'bg-yellow-500',
                  active: 'bg-green-600',
                  deleted: 'bg-red-600',
                }[status]
              }
            />
            {status}
          </label>
        ))}
      </Picker>
      <Picker label={name ? 'Created by · ' + name : 'Created by'}>
        <input
          aria-label="Search members"
          placeholder="Search members..."
          className="mb-2 w-full rounded-md border border-field px-3 py-2"
          value={term}
          onChange={e => setTerm(e.target.value)}
        />
        <Popover.Close asChild>
          <button
            className="block w-full p-2 text-left hover:bg-neutral-50"
            onClick={() => change({ creator: undefined })}
          >
            Anyone
          </button>
        </Popover.Close>
        {members
          .filter(m =>
            m.display_name.toLowerCase().includes(term.trim().toLowerCase()),
          )
          .map(m => (
            <Popover.Close key={m.id} asChild>
              <button
                className="flex w-full max-w-64 items-center gap-2 p-2 text-left wrap-anywhere hover:bg-neutral-50"
                onClick={() => {
                  setTerm('');
                  change({ creator: m.id });
                }}
              >
                <Avatar name={m.display_name} />
                {m.display_name}
              </button>
            </Popover.Close>
          ))}
      </Picker>
      <Picker
        icon={calendar}
        label={
          filters.from || filters.to
            ? [filters.from, filters.to].filter(Boolean).join(' – ')
            : 'Creation date'
        }
      >
        <DateRange filters={filters} change={change} />
      </Picker>
      <label className="flex min-h-12 items-center justify-center gap-2 rounded-md border border-field md:hidden">
        Rows per page ·{' '}
        <select
          value={filters.pageSize}
          onChange={e => change({ pageSize: Number(e.target.value) })}
        >
          {[10, 20, 50].map(n => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <Button variant="plain" className="px-2 text-secondary" onClick={reset}>
        Reset filters
      </Button>
    </>
  );
}
export function CatalogFilters(props: Props) {
  const { filters, change } = props;
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [input, setInput] = useState<string>();
  const count = [
    filters.status !== defaultStatus,
    filters.creator,
    filters.from || filters.to,
  ].filter(Boolean).length;
  const commitSearch = useCallback(() => {
    if (input === undefined) return;
    const q = input.trim() || undefined;
    setInput(undefined);
    if (q !== filters.q) change({ q });
  }, [input, filters.q, change]);
  useDebounce(commitSearch, input === undefined ? null : 350);
  return (
    <>
      <div className="order-3 flex w-full items-center gap-3 md:order-none md:ml-auto md:w-auto">
        <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-field px-3 focus-within:border-ink md:w-[205px] xl:w-[260px]">
          <img src={search} alt="" />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search products..."
            maxLength={200}
            className="min-w-0 flex-1 outline-none"
            value={input ?? filters.q ?? ''}
            onChange={e => setInput(e.target.value)}
          />
        </label>
        <Button
          variant="icon"
          aria-label="Filters"
          aria-expanded={open || sheet}
          className="min-h-9 min-w-9 border border-field aria-expanded:bg-neutral-100"
          onClick={() =>
            window.matchMedia('(min-width:768px)').matches
              ? setOpen(!open)
              : setSheet(true)
          }
        >
          <img src={filter} alt="" />
          {count || null}
        </Button>
      </div>
      {open && (
        <div className="order-last hidden basis-full flex-wrap gap-3 pt-2 md:flex">
          <Choices {...props} />
        </div>
      )}
      <Dialog.Root open={sheet} onOpenChange={setSheet}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-30 bg-black/35" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-x-0 bottom-0 z-40 flex max-h-[90dvh] flex-col gap-5 overflow-y-auto rounded-t-xl bg-white p-5 pb-10"
          >
            <Dialog.Title className="mb-2 text-xl font-semibold">
              Filters
            </Dialog.Title>
            <Choices {...props} />
            <Dialog.Close asChild>
              <Button>Show products</Button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
