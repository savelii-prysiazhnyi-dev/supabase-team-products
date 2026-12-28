import { useState } from 'react';
import { AlertDialog } from 'radix-ui';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useTransitionProduct } from '../hooks/useProducts';
import type { Product } from '../schemas/product';
import type { Transition } from '../api/productApi';
import publish from '../icons/ArrowUpFromLine.svg';
import trash from '../icons/Trash2.svg';

export function ProductActions({
  product,
  disabled,
}: {
  product: Product;
  disabled: boolean;
}) {
  const [target, setTarget] = useState<Transition & { title: string }>();
  const mutation = useTransitionProduct();
  const deleting = target?.action === 'delete';
  function trigger(action: Transition['action']) {
    const label = action === 'delete' ? 'Delete' : 'Publish';
    return (
      <Button
        variant="icon"
        disabled={disabled || mutation.isPending}
        title={label}
        aria-label={label + ' ' + product.title}
        className={
          action === 'delete'
            ? 'hover:bg-red-50 hover:[&>img]:[filter:brightness(0)_saturate(100%)_invert(22%)_sepia(95%)_saturate(3000%)]'
            : ''
        }
        onClick={() => {
          mutation.reset();
          setTarget({
            action,
            id: product.id,
            title: product.title,
            expectedVersion: product.version,
          });
        }}
      >
        <img src={action === 'delete' ? trash : publish} alt="" />
        <span className="md:hidden">{label}</span>
      </Button>
    );
  }
  return (
    <>
      <div className="flex justify-end gap-1">
        {product.status === 'draft' && trigger('publish')}
        {product.status !== 'deleted' && trigger('delete')}
      </div>
      {target && (
        <AlertDialog.Root
          open
          onOpenChange={open => {
            if (!open && !mutation.isPending) setTarget(undefined);
          }}
        >
          <AlertDialog.Portal>
            <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
            <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(440px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-6 shadow-xl">
              <AlertDialog.Title className="text-xl font-semibold">
                {deleting ? 'Delete' : 'Publish'} product?
              </AlertDialog.Title>
              <AlertDialog.Description className="mt-3 wrap-anywhere text-secondary">
                {target.title}{' '}
                {deleting
                  ? 'will be marked as deleted and eligible for permanent removal after 14 days.'
                  : 'will become active. You won’t be able to edit it after publishing.'}
              </AlertDialog.Description>
              {mutation.error && (
                <p role="alert" className="mt-3 text-red-600">
                  {mutation.error.message}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3">
                <AlertDialog.Cancel asChild>
                  <Button
                    disabled={mutation.isPending}
                    variant="secondary"
                    className="w-auto px-5"
                  >
                    Cancel
                  </Button>
                </AlertDialog.Cancel>
                <Button
                  className={
                    'w-auto px-5 ' +
                    (deleting ? 'bg-red-600 hover:bg-red-700' : '')
                  }
                  pending={mutation.isPending}
                  onClick={() =>
                    mutation.mutate(target, {
                      onSuccess: () => {
                        setTarget(undefined);
                        toast.success(
                          deleting ? 'Product deleted' : 'Product published',
                        );
                      },
                    })
                  }
                >
                  {deleting ? 'Delete' : 'Publish'}
                </Button>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      )}
    </>
  );
}
