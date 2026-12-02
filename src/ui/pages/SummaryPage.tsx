import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { loadDemoData } from '../../application/demoData';
import { RANGES, summarise, type RangeKey } from '../../domain/portfolio';
import { monthOf } from '../../domain/dates';
import { useData, useServices, useTheme } from '../AppProviders';
import { Allocation } from '../components/Allocation';
import { AccountFormSheet } from '../components/AccountForm';
import { DeltaChip } from '../components/DeltaChip';
import { IconChevron, IconPlus } from '../components/Icons';
import { Segmented } from '../components/Segmented';
import { Sparkline } from '../components/Sparkline';
import { useToast } from '../components/Toast';
import { Legend, ValueChart } from '../components/ValueChart';
import { useChartModel, type Breakdown } from '../hooks/useChartModel';
import { usePersistentState } from '../hooks/usePersistentState';

export function SummaryPage() {
  const { accounts, entries, today, ready } = useData();
  const { fmt, accountColor } = useTheme();
  const navigate = useNavigate();
  const [range, setRange] = usePersistentState<RangeKey>('summary.range', '1Y');
  const [breakdown, setBreakdown] = usePersistentState<Breakdown>('summary.breakdown', 'type');
  const { rows, series, timeline } = useChartModel(range, breakdown);
  const summary = useMemo(() => summarise(accounts, entries, today), [accounts, entries, today]);

  if (!ready) return <div className="page" />;
  if (accounts.length === 0) return <Welcome />;

  const stale = !summary.lastUpdated || monthOf(summary.lastUpdated) < monthOf(today);
  const sparkFor = (id: string) => timeline.slice(-12).map((p) => p.byAccount[id]).filter((v): v is number => v !== undefined);
  const active = summary.accounts.filter((a) => !a.account.archived || (a.latest && a.latest.amount !== 0));

  return (
    <div className="page">
      <header className="hero">
        <p className="eyebrow">Net worth</p>
        <h1 className="hero-value">{fmt.money(summary.total)}</h1>
        <div className="hero-deltas">
          <DeltaChip change={summary.monthChange} label="this month" />
          <DeltaChip change={summary.yearChange} label="12 months" compact />
        </div>
        {summary.lastUpdated && <p className="hero-meta">Last updated {fmt.date(summary.lastUpdated)}</p>}
      </header>

      {entries.length === 0 ? (
        <section className="card callout">
          <h2>Record your first balances</h2>
          <p>Enter today’s balance for each account. Come back each month to build your history.</p>
          <Link to="/update" className="btn btn-primary">
            Update balances
          </Link>
        </section>
      ) : (
        stale && (
          <Link to="/update" className="card nudge">
            <div>
              <strong>It’s a new month</strong>
              <span>Update your balances for {fmt.month(monthOf(today), 'long')}</span>
            </div>
            <IconChevron />
          </Link>
        )
      )}

      {entries.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>Balance over time</h2>
          </div>
          <div className="filters">
            <Segmented label="Time range" value={range} onChange={setRange} options={RANGES.map((r) => ({ id: r.id, label: r.label }))} />
            <Segmented
              label="Breakdown"
              value={breakdown}
              onChange={setBreakdown}
              options={[
                { id: 'type', label: 'By type' },
                { id: 'account', label: 'By account' },
              ]}
            />
          </div>
          <ValueChart data={rows} series={series} ariaLabel={`Net worth over time, ${breakdown === 'type' ? 'by account type' : 'by account'}`} />
          {series.length > 1 && <Legend series={series} />}
          {rows.length === 1 && <p className="hint">Add next month’s balances to start seeing a trend.</p>}
        </section>
      )}

      {summary.total !== 0 && (
        <section className="card">
          <div className="card-head">
            <h2>Allocation</h2>
          </div>
          <Allocation byType={summary.byType} />
        </section>
      )}

      <section className="card list-card">
        <div className="card-head">
          <h2>Accounts</h2>
          <Link to="/accounts" className="link">
            Manage
          </Link>
        </div>
        <ul className="rows">
          {active.map(({ account, latest, sinceLast }) => (
            <li key={account.id}>
              <button className="row" onClick={() => navigate(`/accounts/${account.id}`)}>
                <span className="key-swatch tall" style={{ background: accountColor(account.id) }} />
                <span className="row-main">
                  <span className="row-title">{account.name}</span>
                  <span className="row-sub">{latest ? `Updated ${fmt.date(latest.date, 'short')}` : 'No balance yet'}</span>
                </span>
                <Sparkline values={sparkFor(account.id)} color={accountColor(account.id)} />
                <span className="row-end">
                  <span className="row-value">{latest ? fmt.money(latest.amount, { whole: true }) : '—'}</span>
                  {sinceLast && <DeltaChip change={sinceLast} compact />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Welcome() {
  const s = useServices();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="page welcome">
      <div className="welcome-art" aria-hidden>
        <svg viewBox="0 0 120 64" width="160">
          <path d="M4 56 L30 44 L52 48 L76 28 L98 30 L116 10" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="116" cy="10" r="5" fill="var(--accent)" />
        </svg>
      </div>
      <h1>Track your net worth, month by month</h1>
      <p className="muted">
        Add your accounts (cash, stocks &amp; shares and pensions), then record their balances whenever you check them. Everything stays on this device.
      </p>
      <div className="stack">
        <button className="btn btn-primary btn-block" onClick={() => setAdding(true)}>
          <IconPlus /> Add your first account
        </button>
        <button
          className="btn btn-secondary btn-block"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await loadDemoData(s);
            toast('Sample data loaded. You can clear it in Settings.');
          }}
        >
          Explore with sample data
        </button>
      </div>
      <AccountFormSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
