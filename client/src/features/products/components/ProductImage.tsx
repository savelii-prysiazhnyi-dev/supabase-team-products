import { useState } from 'react';
import { Dialog } from 'radix-ui';
import { ImageIcon, ImageOff } from 'lucide-react';
import type { Product } from '../schemas/product';
import { useLatestProduct } from '../hooks/useProducts';
import closeIcon from '../icons/X.svg';

export function ProductImage({
  product,
  preview = false,
}: {
  product: Product;
  preview?: boolean;
}) {
  const [replacement, setReplacement] = useState<string | null>();
  const [loading, setLoading] = useState(false);
  const latest = useLatestProduct();
  const size = preview ? 'h-full w-full' : 'size-10 shrink-0';
  if (!product.hasImage)
    return (
      <span
        className={
          size +
          ' grid place-items-center rounded-md bg-neutral-100 text-neutral-400'
        }
      >
        <ImageIcon aria-label="No image" size={preview ? 36 : 18} />
      </span>
    );
  const path = replacement === undefined ? product.imageUrl : replacement;
  async function retry(manual = false) {
    if (loading) return;
    if (!manual && replacement !== undefined) {
      setReplacement(null);
      return;
    }
    setLoading(true);
    try {
      const refreshed = await latest(product.id);
      setReplacement(
        refreshed.version === product.version ||
          (product.imageId != null && refreshed.imageId === product.imageId)
          ? refreshed.imageUrl
          : null,
      );
    } catch {
      setReplacement(null);
    } finally {
      setLoading(false);
    }
  }
  if (!path)
    return (
      <button
        type="button"
        className={
          size +
          ' grid place-items-center rounded-md bg-neutral-100 text-secondary'
        }
        aria-label="Image unavailable. Retry"
        onClick={() => void retry(true)}
        disabled={loading}
      >
        <ImageOff size={18} />
      </button>
    );
  const src = import.meta.env.VITE_SUPABASE_URL + path;
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={'View image of ' + product.title}
          className={
            size + ' overflow-hidden rounded-md border border-line bg-white'
          }
        >
          <img
            key={replacement === undefined ? 'initial' : 'refreshed'}
            className={
              'size-full ' + (preview ? 'object-contain' : 'object-cover')
            }
            src={src}
            alt=""
            onError={() => void retry()}
          />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/90" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-40 grid place-items-center p-8"
        >
          <Dialog.Title className="sr-only">{product.title}</Dialog.Title>
          <img
            className="max-h-[88dvh] max-w-full object-contain"
            src={src}
            alt={product.title}
            onError={() => void retry()}
          />
          <Dialog.Close
            aria-label="Close"
            className="absolute right-5 top-5 rounded-full bg-white p-2"
          >
            <img src={closeIcon} alt="" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
