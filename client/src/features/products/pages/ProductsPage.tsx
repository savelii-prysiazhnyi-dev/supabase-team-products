import { CatalogFilters } from '../components/CatalogFilters';
import { useState } from 'react';
import { Toaster, toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CreateDialog } from '../components/CreateDialog';
import { ProductTable } from '../components/ProductTable';
import { useCatalogFilters } from '../hooks/useCatalogFilters';
import type { Product } from '../schemas/product';
import plus from '../icons/Plus.svg';
import { Pagination } from '../components/Pagination';

export function ProductsPage() {
  const { filters, filtered, change, reset, navigate, products, tableKey } =
    useCatalogFilters();
  const { page, pageSize } = filters;
  const { items = [], total = 0 } = products.data ?? {};
  const [creating, setCreating] = useState(false);
  const [reveal, setReveal] = useState('');
  function created(product: Product) {
    setCreating(false);
    toast.success('Product created', {
      action: {
        label: 'View product',
        onClick: () => {
          setReveal(product.id);
          if (page !== 1 || filtered || filters.sort === 'oldest') reset();
        },
      },
    });
  }
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-5 p-4 md:p-5 lg:gap-8 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl md:text-[28px]">Products</h1>
        <CatalogFilters filters={filters} change={change} reset={reset} />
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
            aria-label="Create product"
            className="min-h-9 w-auto px-4"
            onClick={() => setCreating(true)}
          >
            <img src={plus} alt="" />
            <span>
              Create<span className="hidden md:inline"> product</span>
            </span>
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
              <ProductTable
                key={tableKey}
                filtered={filtered}
                reset={reset}
                oldest={filters.sort === 'oldest'}
                sort={() =>
                  change({
                    sort: filters.sort === 'oldest' ? 'newest' : 'oldest',
                  })
                }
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
