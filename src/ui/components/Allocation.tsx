import type { ByType } from '../../domain/portfolio';
import { ACCOUNT_TYPES } from '../../domain/types';
import { useTheme } from '../AppProviders';

/** Current split by account type: a segmented bar plus a table of exact values. */
export function Allocation({ byType }: { byType: ByType }) {
  const { fmt, typeColor } = useTheme();
  const rows = ACCOUNT_TYPES.map((t) => ({ ...t, value: byType[t.id] })).filter((r) => r.value !== 0);
  const positive = rows.reduce((s, r) => s + Math.max(0, r.value), 0);
  if (rows.length === 0) return null;
  return (
    <div className="allocation">
      <div className="alloc-bar" aria-hidden>
        {rows
          .filter((r) => r.value > 0)
          .map((r) => (
            <span key={r.id} style={{ flexGrow: r.value, background: typeColor(r.id) }} />
          ))}
      </div>
      <table className="alloc-table">
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                <span className="key-swatch" style={{ background: typeColor(r.id) }} />
                {r.label}
              </th>
              <td className="num">{fmt.money(r.value, { whole: true })}</td>
              <td className="num muted">{positive > 0 && r.value > 0 ? fmt.pct(r.value / positive) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
