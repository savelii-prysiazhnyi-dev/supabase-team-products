import { useCallback, useState } from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { Product } from '../schemas/product';
import arrow from '../icons/ArrowDown.svg';
import { columns, ProductRow } from './ProductRow';

type Props = {
  filtered: boolean;
  reset: () => void;
  oldest: boolean;
  sort: () => void;
  items: Product[];
  reveal: string;
  onReveal: () => void;
  empty: boolean;
  create: () => void;
  first: () => void;
};
export function ProductTable({
  filtered,
  reset,
  oldest,
  sort,
  items,
  reveal,
  onReveal,
  empty,
  create,
  first,
}: Props) {
  // A background refresh can push an unsaved row off the current page.
  const [pinned, setPinned] = useState<Record<string, Product>>({});
  const pin = useCallback(
    (product: Product, editing: boolean) =>
      setPinned(old => {
        if (editing === !!old[product.id]) return old;
        const next = { ...old };
        if (editing) next[product.id] = product;
        else delete next[product.id];
        return next;
      }),
    [],
  );
  const rows = items.concat(
    Object.values(pinned).filter(p => !items.some(item => item.id === p.id)),
  );
  if (!rows.length)
    return (
      <div className="grid flex-1 place-content-center justify-items-center gap-4 rounded-xl border border-line text-center">
        <PackageOpen size={40} strokeWidth={1.3} className="text-neutral-400" />
        <h2 className="text-lg font-semibold">
          {filtered
            ? 'No matching products'
            : empty
              ? 'No products yet'
              : 'This page is empty'}
        </h2>
        <Button
          variant="secondary"
          className="w-auto px-4"
          onClick={filtered ? reset : empty ? create : first}
        >
          {filtered
            ? 'Reset filters'
            : empty
              ? 'Create your first product'
              : 'First page'}
        </Button>
      </div>
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-line">
      <div
        className={
          columns +
          ' shrink-0 bg-neutral-50 px-3 py-3 text-[13px] text-secondary sm:px-4'
        }
      >
        <span className="pl-6 sm:pl-7">Product</span>
        <button className="hidden items-center gap-2 md:flex" onClick={sort}>
          Created{' '}
          <img
            src={arrow}
            className={oldest ? 'rotate-180' : ''}
            alt={oldest ? 'Oldest first' : 'Newest first'}
          />
        </button>
        <span className="hidden xl:block">Created by</span>
        <span>Status</span>
        <span className="hidden text-center md:block">Actions</span>
      </div>
      <div className="overflow-y-auto">
        {rows.map(product => (
          <ProductRow
            key={product.id}
            product={product}
            reveal={product.id === reveal}
            onReveal={onReveal}
            pin={pin}
          />
        ))}
      </div>
    </div>
  );
}
