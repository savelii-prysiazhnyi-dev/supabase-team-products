import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Toaster, toast } from 'sonner';
import { PackageOpen, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CreateDialog } from '../components/CreateDialog';
import { columns, ProductRow } from '../components/ProductRow';
import { useProducts } from '../hooks/useProducts';
import type { Product } from '../schemas/product';
import plus from '../icons/Plus.svg';
import arrow from '../icons/ArrowDown.svg';
import { Pagination } from '../components/Pagination';

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const size = Number(params.get('pageSize'));
  const pageSize = [10, 20, 50].includes(size) ? size : 20;
  const current = Number(params.get('page'));
  const page =
    Number.isInteger(current) && current >= 1 && current <= 1000000
      ? current
      : 1;
  const [creating, setCreating] = useState(false);
  const [reveal, setReveal] = useState('');
  const products = useProducts(page, pageSize);
  const { items = [], total = 0 } = products.data ?? {};
  function navigate(number: number, limit = pageSize) {
    setParams({ page: String(number), pageSize: String(limit) });
  }
  function created(product: Product) {
    setCreating(false);
    toast.success('Product created', {
      action: {
        label: 'View product',
        onClick: () => {
          setReveal(product.id);
          if (page !== 1) navigate(1);
        },
      },
    });
  }
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-5 p-4 md:p-5 lg:gap-8 lg:p-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl md:text-[28px]">Products</h1>
        <div className="flex items-center gap-2">
          <Button
            aria-label="Refresh products"
            variant="icon"
            disabled={products.isFetching}
            onClick={() => void products.refetch()}
          >
            <RefreshCw
              size={16}
              className={products.isFetching ? 'animate-spin' : ''}
            />
          </Button>
          <Button
            className="min-h-9 w-auto px-4"
            onClick={() => setCreating(true)}
          >
            <img src={plus} alt="" />
            Create product
          </Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {products.isError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-lg border border-line p-4"
          >
            Unable to load products.
            <Button variant="plain" onClick={() => void products.refetch()}>
              Retry
            </Button>
          </div>
        )}
        {products.isPending ? (
          <div
            aria-label="Loading products"
            className="animate-pulse space-y-3"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-12 rounded-md bg-neutral-100" />
            ))}
          </div>
        ) : (
          products.data && (
            <>
              <Catalog
                key={page + '-' + pageSize}
                items={items}
                reveal={reveal}
                onReveal={() => setReveal('')}
                empty={!total}
                create={() => setCreating(true)}
                first={() => navigate(1)}
              />
              {items.length > 0 && (
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  count={items.length}
                  total={total}
                  navigate={navigate}
                />
              )}
            </>
          )
        )}
      </div>
      {creating && (
        <CreateDialog onClose={() => setCreating(false)} onSaved={created} />
      )}
      <Toaster position="bottom-center" />
    </section>
  );
}

type CatalogProps = {
  items: Product[];
  reveal: string;
  onReveal: () => void;
  empty: boolean;
  create: () => void;
  first: () => void;
};
function Catalog({
  items,
  reveal,
  onReveal,
  empty,
  create,
  first,
}: CatalogProps) {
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
          {empty ? 'No products yet' : 'This page is empty'}
        </h2>
        <Button
          variant="secondary"
          className="w-auto px-4"
          onClick={empty ? create : first}
        >
          {empty ? 'Create your first product' : 'First page'}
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
        <span className="hidden items-center gap-2 sm:flex">
          Created <img src={arrow} alt="Newest first" />
        </span>
        <span className="hidden xl:block">Created by</span>
        <span>Status</span>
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
