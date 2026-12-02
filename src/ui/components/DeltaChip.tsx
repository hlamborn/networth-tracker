import type { Change } from '../../domain/portfolio';
import { useTheme } from '../AppProviders';
import { IconDown, IconUp } from './Icons';

/** Change indicator: direction is carried by icon + sign + colour, never colour alone. */
export function DeltaChip({ change, label, compact }: { change: Change | null | undefined; label?: string; compact?: boolean }) {
  const { fmt } = useTheme();
  if (!change) return null;
  const dir = change.amount > 0 ? 'up' : change.amount < 0 ? 'down' : 'flat';
  return (
    <span className={`delta delta-${dir}`}>
      {dir === 'up' && <IconUp />}
      {dir === 'down' && <IconDown />}
      <span className="delta-value">
        {fmt.money(change.amount, { signed: true, whole: compact })}
        {change.pct !== null && !compact && <span className="delta-pct"> ({fmt.pct(change.pct, true)})</span>}
      </span>
      {label && <span className="delta-label">{label}</span>}
    </span>
  );
}
