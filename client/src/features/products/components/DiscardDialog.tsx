import { AlertDialog } from 'radix-ui';
import { Button } from '@/components/ui/Button';

export function DiscardDialog({
  keep,
  discard,
}: {
  keep: () => void;
  discard: () => void;
}) {
  return (
    <AlertDialog.Root
      open
      onOpenChange={open => {
        if (!open) keep();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <AlertDialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(420px,92vw)] rounded-xl bg-white p-6 shadow-xl">
          <AlertDialog.Title className="text-xl font-semibold">
            Discard changes?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-secondary">
            Your unsaved changes will be lost.
          </AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" className="w-auto px-4">
                Keep editing
              </Button>
            </AlertDialog.Cancel>
            <Button
              className="w-auto bg-red-600 px-4 hover:bg-red-700"
              onClick={discard}
            >
              Discard
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
