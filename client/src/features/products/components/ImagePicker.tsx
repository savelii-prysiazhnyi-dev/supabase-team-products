import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { Product } from '../schemas/product';
import uploadIcon from '../icons/Upload.svg';
import { ProductImage } from './ProductImage';

type Props = {
  product?: Product;
  file?: File | null;
  change: (file?: File | null) => void;
  error?: string;
};
export function ImagePicker({ product, file, change, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');
  const [invalid, setInvalid] = useState('');
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const existing = file === undefined && product?.hasImage;
  function select(files: FileList | null) {
    if (!files?.length) return;
    const candidate = files[0];
    if (
      files.length !== 1 ||
      !['image/png', 'image/webp', 'image/jpeg'].includes(candidate.type) ||
      !candidate.size ||
      candidate.size > 2097152
    ) {
      setInvalid('Choose one JPEG, PNG or WebP up to 2 MiB.');
      return;
    }
    setInvalid('');
    change(candidate);
  }
  const choose = () => input.current?.click();
  return (
    <div
      className={product ? 'w-full md:w-[180px]' : 'w-full'}
      onDragOver={event => event.preventDefault()}
      onDrop={event => {
        event.preventDefault();
        if (!input.current?.matches(':disabled'))
          select(event.dataTransfer.files);
      }}
    >
      {!product && <h3 className="mb-2 font-medium">Product image</h3>}
      <input
        hidden
        type="file"
        aria-label="Product image"
        accept="image/jpeg,image/png,image/webp"
        ref={input}
        onChange={event => {
          select(event.target.files);
          event.target.value = '';
        }}
      />
      {file || existing ? (
        <div className="grid justify-items-center gap-2">
          <div className="h-32 w-full md:h-[140px]">
            {file ? (
              <img
                className="size-full rounded-md object-contain"
                alt="Selected product"
                src={preview || undefined}
              />
            ) : (
              product && (
                <ProductImage
                  product={product}
                  preview
                  key={product.imageUrl}
                />
              )
            )}
          </div>
          <div className="flex gap-4 text-[13px]">
            <Button variant="plain" onClick={choose}>
              {product ? 'Replace image' : 'Replace'}
            </Button>
            <Button
              variant="plain"
              onClick={() => {
                setInvalid('');
                change(product?.hasImage ? null : undefined);
              }}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={choose}
          className="flex h-[165px] w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-field bg-white hover:bg-neutral-50"
        >
          <img src={uploadIcon} alt="" />
          <span className="font-medium">
            {product ? 'Add image' : 'Drop an image or browse files'}
          </span>
          <span className="text-xs text-secondary">
            JPEG, PNG, WebP · 2 MiB max
            <br />
            Still images · 4096 px per side
            <br />
            4,194,304 pixels max
          </span>
        </button>
      )}
      {(invalid || error) && (
        <p role="alert" className="mt-2">
          {invalid || error}
        </p>
      )}
    </div>
  );
}
