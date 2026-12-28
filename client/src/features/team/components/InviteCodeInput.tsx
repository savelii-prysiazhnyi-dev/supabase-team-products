import { ArrowRight } from 'lucide-react';
import { Label } from '@/components/ui/Label';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import type { ControllerRenderProps } from 'react-hook-form';
import type { JoinTeam } from '../schemas/team';

type Props = {
  field: ControllerRenderProps<JoinTeam, 'inviteCode'>;
  pending: boolean;
  invalid: boolean;
};
export function InviteCodeInput({ field, pending, invalid }: Props) {
  return (
    <div>
      <Label className="font-medium" htmlFor="invite">
        Invite code
      </Label>
      <div className="relative mt-2 flex h-16 items-center border border-ink focus-within:ring-1">
        <input
          {...field}
          id="invite"
          autoComplete="off"
          maxLength={6}
          onPaste={event => {
            event.preventDefault();
            const code = event.clipboardData
              .getData('text')
              .trim()
              .toUpperCase();
            field.onChange(code);
          }}
          aria-invalid={invalid}
          className={cn(
            'absolute inset-y-0 left-0 w-[calc(100%-56px)] px-3 font-mono',
            field.value.length <= 6 && 'opacity-0',
          )}
          onChange={e => field.onChange(e.target.value.trim().toUpperCase())}
        />
        <div
          aria-hidden
          className={cn(
            'pointer-events-none flex flex-1 gap-3 p-3',
            field.value.length > 6 && 'invisible',
          )}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'flex-1 text-center font-mono text-2xl border-b border-neutral-400',
                field.value.length === i && 'border-b-2 border-ink',
                invalid && 'border-red-600',
              )}
            >
              {field.value[i] || ' '}
            </span>
          ))}
        </div>
        <button
          type="submit"
          aria-label="Join team"
          disabled={pending}
          className="m-2 bg-ink p-2.5 text-white"
        >
          {pending ? <Spinner /> : <ArrowRight size={20} />}
        </button>
      </div>
    </div>
  );
}
