import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { buildTimeline, change, RANGES, sliceRange, type RangeKey } from '../../domain/portfolio';
import { accountTypeLabel, type BalanceEntry } from '../../domain/types';
import { useData, useServices, useTheme } from '../AppProviders';
import { AccountFormSheet } from '../components/AccountForm';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { DeltaChip } from '../components/DeltaChip';
import { EntrySheet } from '../components/EntryForm';
import { IconBack, IconEdit, IconPlus } from '../components/Icons';
import { Segmented } from '../components/Segmented';
import { useToast } from '../components/Toast';
import { ValueChart } from '../components/ValueChart';
import { usePersistentState } from '../hooks/usePersistentState';

export function AccountDetailPage() {
  const { id } = useParams();
  const { accounts, entries, today, ready } = useData();
  const { fmt, accountColor, typeColor } = useTheme();
  const s = useServices();
  const toast = useToast();
  const navigate = useNavigate();
  const [range, setRange] = usePersistentState<RangeKey>('account.range', 'ALL');
  const [editing, setEditing] = useState(false);
  const [entrySheet, setEntrySheet] = useState<{ entry?: BalanceEntry } | null>(null);
  const [confirm, setConfirm] = useState<'delete' | null>(null);

  const account = accounts.find((a) => a.id === id);
  const history = useMemo(() => entries.filter((e) => e.accountId === id).sort((a, b) => b.date.localeCompare(a.date)), [entries, id]);
  const rows = useMemo(() => {
    if (!account) return [];
    const tl = sliceRange(buildTimeline([account], history, today), range);
    return tl.filter((p) => p.byAccount[account.id] !== undefined).map((p) => ({ month: p.month, date: p.date, total: p.total, v: p.total }));
  }, [account, history, today, range]);

  if (!ready) return <div className="page" />;
  if (!account)
    return (
      <div className="page">
        <div className="card empty">
          <p>This account no longer exists.</p>
          <button className="btn btn-secondary" onClick={() => navigate('/accounts', { replace: true })}>
            Back to accounts
          </button>
        </div>
      </div>
    );

  const latest = history[0];
  const rangeStart = rows[0]?.v;
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/accounts'));

  return (
    <div className="page">
      <header className="detail-head">
        <button className="icon-btn" onClick={goBack} aria-label="Back">
          <IconBack />
        </button>
        <div className="detail-title">
          <h1>{account.name}</h1>
          <p>
            <span className="key-swatch" style={{ background: typeColor(account.type) }} />
            {accountTypeLabel(account.type)}
            {account.provider && <> · {account.provider}</>}
            {account.archived && <span className="badge">Archived</span>}
          </p>
        </div>
        <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Edit account">
          <IconEdit />
        </button>
      </header>

      <section className="hero hero-sm">
        <p className="eyebrow">{latest ? `Balance on ${fmt.date(latest.date)}` : 'No balance recorded'}</p>
        <div className="hero-value">{latest ? fmt.money(latest.amount) : '—'}</div>
        {latest && rangeStart !== undefined && rows.length > 1 && (
          <div className="hero-deltas">
            <DeltaChip change={change(rangeStart, latest.amount)} label={range === 'ALL' ? 'all time' : `over ${RANGES.find((r) => r.id === range)?.label}`} />
          </div>
        )}
        <button className="btn btn-primary" onClick={() => setEntrySheet({})}>
          <IconPlus width={18} height={18} /> Add balance
        </button>
      </section>

      {rows.length > 0 && (
        <section className="card">
          <div className="filters">
            <Segmented label="Time range" value={range} onChange={setRange} options={RANGES.map((r) => ({ id: r.id, label: r.label }))} />
          </div>
          <ValueChart
            data={rows}
            series={[{ key: 'v', label: account.name, color: accountColor(account.id) }]}
            stacked={false}
            height={220}
            ariaLabel={`${account.name} balance over time`}
          />
        </section>
      )}

      <section className="card list-card">
        <div className="card-head">
          <h2>History</h2>
          <span className="muted small">{history.length} {history.length === 1 ? 'entry' : 'entries'}</span>
        </div>
        {history.length === 0 ? (
          <p className="empty-inline">Record a balance to start this account’s history.</p>
        ) : (
          <ul className="rows">
            {history.map((e, i) => {
              const prev = history[i + 1];
              return (
                <li key={e.id}>
                  <button className="row" onClick={() => setEntrySheet({ entry: e })}>
                    <span className="row-main">
                      <span className="row-title">{fmt.date(e.date)}</span>
                      {e.note && <span className="row-sub">{e.note}</span>}
                    </span>
                    <span className="row-end">
                      <span className="row-value">{fmt.money(e.amount)}</span>
                      {prev && <DeltaChip change={change(prev.amount, e.amount)} compact />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="action-list">
        <button
          className="btn btn-secondary btn-block"
          onClick={async () => {
            await s.accounts.setArchived(account.id, !account.archived);
            toast(account.archived ? 'Account restored' : 'Account archived. History is kept.');
          }}
        >
          {account.archived ? 'Restore account' : 'Archive account'}
        </button>
        <button className="btn btn-ghost-danger btn-block" onClick={() => setConfirm('delete')}>
          Delete account
        </button>
        {!account.archived && <p className="hint">Closed an account? Record a final balance of 0, then archive it. Your past net worth stays accurate.</p>}
      </section>

      <AccountFormSheet open={editing} onClose={() => setEditing(false)} account={account} />
      <EntrySheet open={!!entrySheet} onClose={() => setEntrySheet(null)} account={account} entry={entrySheet?.entry} suggested={latest?.amount} />
      <ConfirmSheet
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title="Delete account?"
        danger
        confirmLabel="Delete permanently"
        body={
          <p>
            This removes <strong>{account.name}</strong> and all {history.length} recorded balances, and changes your historical net worth. To keep history,
            archive it instead.
          </p>
        }
        onConfirm={async () => {
          await s.accounts.delete(account.id);
          toast(`${account.name} deleted`);
          // Let the sheet's history entry unwind before navigating away.
          setTimeout(() => navigate('/accounts', { replace: true }), 80);
        }}
      />
    </div>
  );
}
