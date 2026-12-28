import { useState } from 'react';
import { Popover } from 'radix-ui';
import { Button } from '@/components/ui/Button';
import left from '../icons/ChevronLeft.svg';
import right from '../icons/ChevronRight1.svg';
import type { CatalogParams, ChangeCatalog } from '../schemas/catalog';

function localDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function DateRange({
  filters,
  change,
}: {
  filters: CatalogParams;
  change: ChangeCatalog;
}) {
  const today = new Date();
  const [month, setMonth] = useState(() =>
    filters.to ? new Date(filters.to + 'T00:00:00') : today,
  );
  const [from, start] = useState(filters.from);
  const [to, end] = useState(filters.to);
  const first = (offset: number) =>
    new Date(month.getFullYear(), month.getMonth() + offset, 1);
  function calendar(offset: number) {
    const date = first(offset);
    const count = new Date(
      date.getFullYear(),
      date.getMonth() + 1,
      0,
    ).getDate();
    return (
      <div className={offset ? 'hidden md:block' : ''}>
        <h3 className="mb-3 text-center font-semibold">
          {date.toLocaleString('en', { month: 'long', year: 'numeric' })}
        </h3>
        <div className="grid grid-cols-7 text-center text-xs">
          {Array.from('SMTWTFS', (day, i) => (
            <span key={i} className="py-2 text-secondary">
              {day}
            </span>
          ))}
          {Array.from({ length: date.getDay() }, (_, i) => (
            <span key={'blank' + i} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const value = localDate(
              new Date(date.getFullYear(), date.getMonth(), i + 1),
            );
            const selected = from && value >= from && value <= (to ?? from);
            return (
              <button
                key={value}
                aria-label={value}
                aria-pressed={!!selected}
                className={
                  'size-8 rounded-md ' +
                  (selected ? 'bg-ink text-white' : 'hover:bg-neutral-100')
                }
                onClick={() => {
                  if (!from || to) {
                    start(value);
                    end(undefined);
                  } else if (value < from) {
                    start(value);
                    end(from);
                  } else end(value);
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <div className="relative flex flex-col-reverse gap-4 md:flex-row">
      <div className="flex max-w-60 flex-wrap gap-2 md:flex-col md:items-start">
        {['Today', 'Last 7 days', 'Last 30 days', 'This month'].map(
          (label, i) => (
            <Button
              key={label}
              variant="plain"
              className="p-1.5"
              onClick={() => {
                const date = new Date(today);
                date.setDate(i === 3 ? 1 : today.getDate() - [0, 6, 29][i]);
                start(localDate(date));
                end(localDate(today));
                setMonth(today);
              }}
            >
              {label}
            </Button>
          ),
        )}
        <Button
          variant="plain"
          className="p-1.5"
          onClick={() => {
            start(undefined);
            end(undefined);
          }}
        >
          Clear
        </Button>
        <Popover.Close asChild>
          <Button
            variant="plain"
            className="p-1.5 font-semibold"
            onClick={() => change({ from, to: to ?? from })}
          >
            Apply
          </Button>
        </Popover.Close>
      </div>
      {calendar(-1)}
      {calendar(0)}
      <button
        aria-label="Previous month"
        className="absolute top-0 left-0 p-1 md:left-28"
        onClick={() => setMonth(first(-1))}
      >
        <img src={left} alt="" />
      </button>
      <button
        aria-label="Next month"
        className="absolute top-0 right-0 p-1"
        onClick={() => setMonth(first(1))}
      >
        <img src={right} alt="" />
      </button>
    </div>
  );
}
