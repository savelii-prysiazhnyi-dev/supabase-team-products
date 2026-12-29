import arrowRight from './ArrowRight.svg';
import { Label } from '@/components/ui/Label';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import type { ControllerRenderProps } from 'react-hook-form';
import type { JoinTeam } from '../schemas/team';

type Props = {
  field: ControllerRenderProps<JoinTeam, 'inviteCode'>;
  pending: boolean;
  invalid: boolean;
  disabled?: boolean;
};
export function InviteCodeInput({ field, pending, invalid, disabled }: Props) {
  return (
    <div>
      <Label className="font-medium" htmlFor="invite">
        Invite code
      </Label>
      <div className="relative mt-2 flex h-[62px] items-center border border-ink focus-within:ring-1">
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
            'absolute inset-y-0 left-0 w-full px-3 font-mono',
            field.value.length >= 6 && 'w-[calc(100%-52px)]',
            field.value.length <= 6 && 'opacity-0',
          )}
          onChange={e => field.onChange(e.target.value.trim().toUpperCase())}
        />
        <div
          aria-hidden
          className={cn(
            'pointer-events-none flex min-w-0 flex-1 justify-between pr-[65px] pl-[15px]',
            field.value.length > 6 && 'invisible',
          )}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-7 w-[26px] min-w-0 border-b border-field text-center font-mono text-[22px] leading-6',
                field.value.length === i && 'border-ink',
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
          hidden={field.value.length < 6}
          disabled={disabled || pending || field.value.length < 6}
          className="absolute right-1 grid size-11 place-items-center hover:bg-neutral-100"
        >
          {pending ? <Spinner /> : <img src={arrowRight} alt="" />}
        </button>
      </div>
    </div>
  );
}
