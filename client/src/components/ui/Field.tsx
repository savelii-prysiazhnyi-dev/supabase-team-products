import { useId, type ComponentProps, type ReactNode } from 'react';
import { Input } from './Input';
import { Label } from './Label';

type Props = ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  action?: ReactNode;
  suffix?: ReactNode;
};
export function Field({ label, error, action, suffix, ...input }: Props) {
  const id = useId();
  return (
    <div>
      <div className="flex justify-between">
        <Label htmlFor={id} className="font-medium">
          {label}
        </Label>
        {action}
      </div>
      <div className="relative">
        <Input
          {...input}
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
        />
        {suffix}
      </div>
      {error && (
        <p role="alert" id={id + '-error'}>
          {error}
        </p>
      )}
    </div>
  );
}
