import { forwardRef, type InputHTMLAttributes } from 'react';
import { useTheme } from '../AppProviders';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
};

export const MoneyInput = forwardRef<HTMLInputElement, Props>(function MoneyInput(
  { value, onChange, invalid, className, ...rest },
  ref,
) {
  const { fmt } = useTheme();
  return (
    <div className={`money-input ${invalid ? 'invalid' : ''} ${className ?? ''}`}>
      <span className="money-prefix" aria-hidden>
        {fmt.symbol}
      </span>
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        {...rest}
      />
    </div>
  );
});
