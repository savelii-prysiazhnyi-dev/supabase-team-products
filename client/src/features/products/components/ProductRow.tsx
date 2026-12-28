import { ProductActions } from './ProductActions';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ProductImage } from './ProductImage';
import { DraftForm } from './DraftForm';
import type { Product } from '../schemas/product';
import chevron from '../icons/ChevronRight.svg';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
export const columns =
  'grid grid-cols-[minmax(0,1fr)_80px] items-center md:grid-cols-[minmax(0,1fr)_130px_100px_84px] xl:grid-cols-[minmax(0,1fr)_16%_18%_12%_84px]';

type Props = {
  product: Product;
  reveal: boolean;
  onReveal: () => void;
  pin: (p: Product, editing: boolean) => void;
};
export function ProductRow({ product, reveal, onReveal, pin }: Props) {
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [initial, setInitial] = useState<Product>();
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reveal) {
      setOpen(true);
      row.current?.scrollIntoView({ block: 'center' });
      onReveal();
    }
  }, [reveal, onReveal]);
  useEffect(() => {
    pin(product, dirty || pending);
  }, [pin, product, dirty, pending]);
  const original =
    initial && (dirty || initial.version >= product.version)
      ? initial
      : product;
  const changeDirty = useCallback(
    (dirty: boolean) => {
      if (dirty) setInitial(original);
      setDirty(dirty);
    },
    [original],
  );
  const actions = (
    <ProductActions product={product} disabled={dirty || pending} />
  );
  const date = new Date(product.created_at);
  function close() {
    setPending(false);
    setOpen(false);
    setDirty(false);
    setInitial(undefined);
  }
  return (
    <div
      ref={row}
      className={
        'border-t border-line ' + (open ? 'bg-neutral-50' : 'bg-white')
      }
    >
      <div
        className={
          columns + ' min-h-14 px-3 hover:bg-neutral-50 sm:px-4 cursor-pointer'
        }
        onClick={event => {
          if (!(event.target as Element).closest('button')) setOpen(!open);
        }}
      >
        <div className="flex min-w-0 items-center gap-2 pr-3 sm:gap-3">
          <button
            type="button"
            aria-label={'Toggle ' + product.title}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="shrink-0 py-3"
          >
            <img className={open ? 'rotate-90' : ''} src={chevron} alt="" />
          </button>
          <ProductImage key={product.imageUrl} product={product} />
          <div className="min-w-0">
            <p className="truncate font-medium" title={product.title}>
              {product.title}
            </p>
            {dirty && (
              <span className="text-xs text-amber-800">Unsaved changes</span>
            )}
          </div>
        </div>
        <time
          className="hidden md:block"
          dateTime={product.created_at}
          title={date.toLocaleString()}
        >
          {dateFormat.format(date)}
        </time>
        <span className="hidden truncate pr-3 xl:block">
          {product.creatorName}
        </span>
        <span className="flex items-center gap-2">
          <span
            className={
              'size-2 rounded-full ' +
              {
                active: 'bg-green-600',
                draft: 'bg-yellow-500',
                deleted: 'bg-red-600',
              }[product.status]
            }
          />
          {product.status[0].toUpperCase() + product.status.slice(1)}
        </span>
        <div className="hidden md:block">{actions}</div>
      </div>
      {(open || dirty || pending) && (
        <div hidden={!open} className="px-4 pt-2 pb-6 md:px-8">
          <p className="mb-4 text-xs text-secondary xl:hidden">
            {product.creatorName} · {dateFormat.format(date)}
          </p>
          <div className="mb-2 md:hidden">{actions}</div>
          {original.status === 'draft' ? (
            <DraftForm
              key={original.version}
              id={product.id}
              product={original}
              onDirty={changeDirty}
              onPending={setPending}
              onCancel={close}
              onSaved={() => {
                close();
                toast.success('Changes saved');
              }}
              onReload={latest => {
                // A locked version unmounts the form before it can clear pending.
                setPending(false);
                setInitial(latest);
                setDirty(false);
              }}
            />
          ) : (
            <div className="flex flex-col gap-6 md:flex-row md:gap-10">
              <div className="size-36 shrink-0 self-center md:size-[164px]">
                <ProductImage
                  key={original.imageUrl}
                  product={original}
                  preview
                />
              </div>
              <div className="min-w-0 space-y-5 wrap-anywhere">
                <h3 className="text-xl font-semibold">{original.title}</h3>
                <p className="whitespace-pre-wrap">{original.description}</p>
                <div className="text-[13px] text-muted">
                  Updated {new Date(original.updated_at).toLocaleString()}
                  {original.deleted_at && (
                    <p>
                      Deleted {dateFormat.format(new Date(original.deleted_at))}
                      <br />
                      Eligible for removal after 14 days
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
