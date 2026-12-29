import {
  useContext,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type Ref,
} from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { ApiError } from '@/lib/api';
import { draftSchema, type Draft, type Product } from '../schemas/product';
import type { CreateAttempt } from '../types/product';
import { useLatestProduct, useSaveDraft } from '../hooks/useProducts';
import { DraftGuard } from '../hooks/useDraftGuard';
import { ImagePicker } from './ImagePicker';
import { DiscardDialog } from './DiscardDialog';

export type DraftFormHandle = {
  hasUnsavedChanges: () => boolean;
  isSubmitting: () => boolean;
};

type Props = {
  ref?: Ref<DraftFormHandle>;
  id: string;
  product?: Product;
  onSaved: (value: Product) => void;
  onCancel: () => void;
  onDirty?: (dirty: boolean) => void;
  onPending: (pending: boolean) => void;
  onReload?: (value: Product) => void;
};
function Counter({ value, max }: { value: string; max: number }) {
  const length = [...value].length;
  return length >= max * 0.9 ? (
    <span className={length > max ? 'text-red-600' : 'text-secondary'}>
      {length}/{max}
    </span>
  ) : null;
}

export function DraftForm({
  ref,
  id,
  product,
  onSaved,
  onCancel,
  onDirty,
  onPending,
  onReload,
}: Props) {
  const [image, setImage] = useState<File | null>();
  const selectedImage = useRef<File | null | undefined>(undefined);
  const submitting = useRef(false);
  const createAttempt = useRef<CreateAttempt | undefined>(undefined);
  const [confirmReload, setConfirmReload] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [reloadFailed, setReloadFailed] = useState(false);
  const [recovered, setRecovered] = useState<Product>();
  const save = useSaveDraft();
  const latest = useLatestProduct();
  const track = useContext(DraftGuard);
  const descriptionId = useId();
  const {
    register,
    getValues,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Draft>({
    resolver: zodResolver(draftSchema),
    defaultValues: {
      title: product?.title ?? '',
      description: product?.description ?? '',
    },
  });
  const dirty = isDirty || image !== undefined;
  const pending = isSubmitting || reloading;
  // A dismissal event may precede the render that propagates form state to
  // the dialog. Read the current values instead of its last reported state.
  useImperativeHandle(
    ref,
    () => ({
      isSubmitting: () => submitting.current,
      hasUnsavedChanges: () => {
        const { title, description } = getValues();
        return (
          title !== (product?.title ?? '') ||
          description !== (product?.description ?? '') ||
          selectedImage.current !== undefined
        );
      },
    }),
    [getValues, product],
  );
  useLayoutEffect(() => {
    onDirty?.(dirty);
  }, [dirty, onDirty]);
  useLayoutEffect(() => {
    onPending(pending);
  }, [pending, onPending]);
  useLayoutEffect(() => {
    track(id, pending ? 'saving' : dirty ? 'dirty' : undefined);
  }, [track, id, dirty, pending]);
  useLayoutEffect(() => () => track(id), [track, id]);

  async function submit(input: Draft) {
    try {
      const saved = await save.mutateAsync({
        ...input,
        id,
        expectedVersion: (product ?? recovered)?.version,
        image: recovered?.hasImage && !image ? null : image,
        createAttempt: product || recovered ? undefined : createAttempt,
      });
      if (
        saved.replayed &&
        (input.title !== saved.title ||
          input.description !== saved.description ||
          !!image !== saved.hasImage ||
          (saved.hasImage &&
            (image !== createAttempt.current?.image ||
              saved.imageId !== createAttempt.current?.imageId)))
      ) {
        setRecovered(saved);
        return;
      }
      onSaved(saved);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const key of ['title', 'description'] as const) {
          const message = error.fields?.[key]?.[0];
          if (message) setError(key, { message });
        }
      }
    }
  }
  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    try {
      await handleSubmit(submit)(event);
    } finally {
      submitting.current = false;
    }
  }
  async function reload() {
    setConfirmReload(false);
    setReloading(true);
    try {
      onReload?.(await latest(id));
    } catch {
      setReloadFailed(true);
    } finally {
      setReloading(false);
    }
  }
  const conflict = save.error instanceof ApiError && save.error.status === 409;
  return (
    <form onSubmit={handleFormSubmit} noValidate>
      <fieldset disabled={pending} className="min-w-0">
        <div
          className={
            product
              ? 'flex flex-col gap-5 md:flex-row md:gap-7'
              : 'flex flex-col-reverse gap-5'
          }
        >
          <ImagePicker
            product={product}
            file={image}
            change={file => {
              selectedImage.current = file;
              setImage(file);
              save.reset();
            }}
            error={
              save.error instanceof ApiError
                ? save.error.fields?.image?.[0]
                : undefined
            }
          />
          <div className="min-w-0 flex-1 space-y-4">
            <Field
              label="Title"
              placeholder="Enter product title"
              {...register('title')}
              error={errors.title?.message}
              className="bg-white"
              action={<Counter value={watch('title')} max={100} />}
            />
            <div>
              <div className="flex justify-between">
                <label htmlFor={descriptionId} className="font-medium">
                  Description
                </label>
                <Counter value={watch('description')} max={2000} />
              </div>
              <textarea
                id={descriptionId}
                aria-invalid={!!errors.description}
                {...register('description')}
                placeholder="Enter description"
                className="mt-2 block h-[105px] w-full resize-y rounded-md border border-field bg-white px-3 py-2 aria-invalid:border-red-600"
              />
              {errors.description && (
                <p role="alert">{errors.description.message}</p>
              )}
            </div>
          </div>
        </div>
        {recovered && (
          <p className="mt-4">
            {recovered.status === 'draft'
              ? 'Your draft was already created. Review these changes before updating it.'
              : 'Your product was already created and is now locked. Copy any unsaved changes before closing.'}
          </p>
        )}
        {conflict && onReload ? (
          <div
            role="alert"
            className="mt-4 flex flex-wrap justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-3"
          >
            <span className="text-amber-950">
              {reloadFailed
                ? 'Unable to reload. Please try again.'
                : 'Another member saved changes. Your edits are preserved.'}
            </span>
            <Button
              variant="plain"
              className="text-ink"
              onClick={() => setConfirmReload(true)}
            >
              Reload latest
            </Button>
          </div>
        ) : (
          save.error && (
            <p className="mt-3" role="alert">
              {save.error.message}
            </p>
          )
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button
            variant="secondary"
            className="w-auto bg-white px-5"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="w-auto px-5"
            pending={pending}
            disabled={
              (!!product && !dirty) ||
              (!!recovered && recovered.status !== 'draft')
            }
          >
            {product || recovered ? 'Save' : 'Save as draft'}
          </Button>
        </div>
      </fieldset>
      {confirmReload && (
        <DiscardDialog
          keep={() => setConfirmReload(false)}
          discard={() => void reload()}
        />
      )}
    </form>
  );
}
