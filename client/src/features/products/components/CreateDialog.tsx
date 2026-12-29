import { useRef, useState } from 'react';
import { Dialog } from 'radix-ui';
import type { Product } from '../schemas/product';
import { DraftForm, type DraftFormHandle } from './DraftForm';
import { DiscardDialog } from './DiscardDialog';
import closeIcon from '../icons/X.svg';

export function CreateDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (product: Product) => void;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const form = useRef<DraftFormHandle>(null);
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  function cancel() {
    if (pending || form.current?.isSubmitting()) return;
    if (form.current?.hasUnsavedChanges()) setConfirm(true);
    else onClose();
  }
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open) cancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-40 max-h-[94dvh] w-[min(520px,92vw)] -translate-1/2 overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6"
        >
          <div className="mb-6 flex items-center justify-between">
            <Dialog.Title className="text-xl font-semibold tracking-tight">
              Create product
            </Dialog.Title>
            <Dialog.Close disabled={pending} aria-label="Close">
              <img src={closeIcon} alt="" />
            </Dialog.Close>
          </div>
          <DraftForm
            ref={form}
            id={id}
            onCancel={cancel}
            onSaved={onSaved}
            onPending={setPending}
          />
          {confirm && (
            <DiscardDialog keep={() => setConfirm(false)} discard={onClose} />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
