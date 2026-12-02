import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { summarise } from '../../domain/portfolio';
import { monthOf } from '../../domain/dates';
import { ACCOUNT_TYPES } from '../../domain/types';
import { useData, useTheme } from '../AppProviders';
import { AccountFormSheet } from '../components/AccountForm';
import { IconChevron, IconPlus } from '../components/Icons';

export function AccountsPage() {
  const { accounts, entries, today } = useData();
  const { fmt, typeColor } = useTheme();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const summary = useMemo(() => summarise(accounts, entries, today), [accounts, entries, today]);
  const live = summary.accounts.filter((a) => !a.account.archived);
  const archived = summary.accounts.filter((a) => a.account.archived);

  const Row = ({ item }: { item: (typeof live)[number] }) => {
    const { account, latest } = item;
    const due = !latest || monthOf(latest.date) < monthOf(today);
    return (
      <li>
        <button className="row" onClick={() => navigate(`/accounts/${account.id}`)}>
          <span className="row-main">
            <span className="row-title">{account.name}</span>
            <span className="row-sub">
              {account.provider && <>{account.provider} · </>}
              {latest ? fmt.date(latest.date, 'short') : 'No balance yet'}
              {due && !account.archived && <span className="badge">Due</span>}
            </span>
          </span>
          <span className="row-value">{latest ? fmt.money(latest.amount) : '—'}</span>
          <IconChevron className="row-chevron" />
        </button>
      </li>
    );
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>Accounts</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
          <IconPlus width={18} height={18} /> Add
        </button>
      </header>

      {accounts.length === 0 && (
        <div className="card empty">
          <p>No accounts yet. Add your current account, ISA, pension and anything else you want to track.</p>
        </div>
      )}

      {ACCOUNT_TYPES.map((t) => {
        const items = live.filter((a) => a.account.type === t.id);
        if (items.length === 0) return null;
        return (
          <section className="card list-card" key={t.id}>
            <div className="card-head">
              <h2>
                <span className="key-swatch" style={{ background: typeColor(t.id) }} />
                {t.label}
              </h2>
              <span className="card-head-value">{fmt.money(summary.byType[t.id], { whole: true })}</span>
            </div>
            <ul className="rows">
              {items.map((i) => (
                <Row key={i.account.id} item={i} />
              ))}
            </ul>
          </section>
        );
      })}

      {archived.length > 0 && (
        <section className="card list-card">
          <button className="card-head as-button" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
            <h2>Archived ({archived.length})</h2>
            <IconChevron className={`rotate ${showArchived ? 'open' : ''}`} />
          </button>
          {showArchived && (
            <ul className="rows">
              {archived.map((i) => (
                <Row key={i.account.id} item={i} />
              ))}
            </ul>
          )}
        </section>
      )}

      <AccountFormSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
