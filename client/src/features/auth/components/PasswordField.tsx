import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';

export function PasswordField(props: ComponentProps<typeof Field>) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      autoComplete="new-password"
      {...props}
      type={visible ? 'text' : 'password'}
      className="pr-11"
      suffix={
        <Button
          variant="icon"
          className="absolute right-1 top-3 text-secondary"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </Button>
      }
    />
  );
}
