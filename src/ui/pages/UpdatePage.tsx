import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { indexEntries, entryAsOf } from '../../domain/portfolio';
import { parseAmount, toInputString } from '../../domain/money';
import { ACCOUNT_TYPES, DomainError } from '../../domain/types';
import { useData, useServices, useTheme } from '../AppProviders';
import { AccountFormSheet } from '../components/AccountForm';
import { IconCalendar, IconCheck, IconCopy, IconPlus } from '../components/Icons';
import { MoneyInput } from '../components/MoneyInput';
import { useToast } from '../components/Toast';

/**
 * The monthly ritual: every active account on one screen, prefilled with what
 * you entered for this date (if anything) and showing the last known value.
 * Only the fields you change are saved.
 */
export function UpdatePage() {
  const { accounts, entries, today, ready } = useData();
  const { fmt, typeColor } = useTheme();
  const s = useServices();
  const toast = useToast();
  const navigate = useNavigate();
  const [date, setDate] = useState(today);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const active = useMemo(
    () => ACCOUNT_TYPES.flatMap((t) => accounts.filter((a) => !a.archived && a.type === t.id)),
    [accounts],
  );
  const index = useMemo(() => indexEntries(entries), [entries]);

  // When the date changes, prefill with entries already recorded on that date.
  useEffect(() => {
    const pre: Record<string, string> = {};
    for (const a of active) {
      const e = index.get(a.id)?.find((x) => x.date === date);
      if (e) pre[a.id] = toInputString(e.amount);
    }
    setValues(pre);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, ready]);

  const info = (accountId: string) => {
    const list = index.get(accountId) ?? [];
    const onDate = list.find((x) => x.date === date);
    const before = entryAsOf(list.filter((x) => x.date < date), date);
    return { onDate, before };
  };

  const parsed = active.map((a) => {
    const raw = values[a.id] ?? '';
    let amount: number | null = null;
    let err: string | undefined;
    try {
      amount = parseAmount(raw);
    } catch (e) {
      err = (e as DomainError).message;
    }
    const { onDate } = info(a.id);
    const changed = amount !== null && amount !== onDate?.amount;
    return { account: a, amount, err, changed };
  });
  const changes = parsed.filter((p) => p.changed && !p.err);

  // Projected total as of this date with the pending values applied.
  const projected = active.reduce((sum, a, i) => {
    const p = parsed[i];
    if (p.amount !== null && !p.err) return sum + p.amount;
    const e = entryAsOf(index.get(a.id) ?? [], date);
    return sum + (e?.amount ?? 0);
  }, 0) + accounts.filter((a) => a.archived).reduce((sum, a) => sum + (entryAsOf(index.get(a.id) ?? [], date)?.amount ?? 0), 0);

  const save = async () => {
    const bad = parsed.filter((p) => p.err);
    if (bad.length) {
      setErrors(Object.fromEntries(bad.map((p) => [p.account.id, p.err!])));
      inputs.current[parsed.indexOf(bad[0])]?.focus();
      return;
    }
    setSaving(true);
    try {
      await s.balances.recordMany(changes.map((p) => ({ accountId: p.account.id, date, amount: p.amount! })));
      toast(`Saved ${changes.length} ${changes.length === 1 ? 'balance' : 'balances'}`);
      navigate('/');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!ready) return <div className="page" />;

  return (
    <div className="page page-with-footer">
      <header className="page-head">
        <h1>Update balances</h1>
      </header>

      <label className="date-pill">
        <IconCalendar />
        <span>Balances as of</span>
        <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Balances as of date" />
      </label>

      {active.length === 0 && (
        <div className="card empty">
          <p>Add an account first, then come back here to record balances.</p>
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <IconPlus width={18} height={18} /> Add account
          </button>
        </div>
      )}

      {ACCOUNT_TYPES.map((t) => {
        const group = parsed.filter((p) => p.account.type === t.id);
        if (!group.length) return null;
        return (
          <section className="card list-card" key={t.id}>
            <div className="card-head">
              <h2>
                <span className="key-swatch" style={{ background: typeColor(t.id) }} />
                {t.label}
              </h2>
            </div>
            <ul className="rows">
              {group.map((p) => {
                const i = parsed.indexOf(p);
                const { onDate, before } = info(p.account.id);
                const err = errors[p.account.id];
                return (
                  <li key={p.account.id} className="update-row">
                    <div className="update-label">
                      <label htmlFor={`amt-${p.account.id}`} className="row-title">
                        {p.account.name}
                      </label>
                      <span className="row-sub">
                        {before ? (
                          <>
                            Last {fmt.money(before.amount)} · {fmt.date(before.date, 'short')}
                          </>
                        ) : (
                          'No earlier balance'
                        )}
                      </span>
                    </div>
                    <div className="update-input">
                      <MoneyInput
                        id={`amt-${p.account.id}`}
                        ref={(el) => (inputs.current[i] = el)}
                        value={values[p.account.id] ?? ''}
                        placeholder={before ? toInputString(before.amount) : '0'}
                        onChange={(v) => {
                          setValues((x) => ({ ...x, [p.account.id]: v }));
                          if (err) setErrors((x) => ({ ...x, [p.account.id]: '' }));
                        }}
                        onFocus={(e) => e.currentTarget.select()}
                        enterKeyHint={i === parsed.length - 1 ? 'done' : 'next'}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const next = inputs.current[i + 1];
                            if (next) next.focus();
                            else e.currentTarget.blur();
                          }
                        }}
                        invalid={!!err}
                      />
                      {before && !values[p.account.id] && (
                        <button
                          className="icon-btn small"
                          title="Unchanged: use last balance"
                          aria-label={`Use last balance for ${p.account.name}`}
                          onClick={() => setValues((x) => ({ ...x, [p.account.id]: toInputString(before.amount) }))}
                        >
                          <IconCopy />
                        </button>
                      )}
                      {p.changed && !p.err && (
                        <span className="saved-mark" aria-label="Will be saved">
                          <IconCheck width={16} height={16} />
                        </span>
                      )}
                    </div>
                    {err && <p className="field-error">{err}</p>}
                    {onDate && !p.changed && <p className="field-note">Already recorded for this date</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {active.length > 0 && (
        <div className="sticky-footer">
          <div className="sticky-total">
            <span className="muted small">Net worth on {fmt.date(date, 'short')}</span>
            <strong>{fmt.money(projected)}</strong>
          </div>
          <button className="btn btn-primary" disabled={changes.length === 0 || saving} onClick={save}>
            {changes.length === 0 ? 'Nothing to save' : `Save ${changes.length}`}
          </button>
        </div>
      )}
      <AccountFormSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
