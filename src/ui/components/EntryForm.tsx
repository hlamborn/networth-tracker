import { useState } from 'react';
import { parseAmount, toInputString } from '../../domain/money';
import type { Account, BalanceEntry } from '../../domain/types';
import { useData, useServices } from '../AppProviders';
import { MoneyInput } from './MoneyInput';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

interface Props {
  open: boolean;
  onClose: () => void;
  account: Account;
  entry?: BalanceEntry;
  /** Prefill for new entries (usually the last known balance). */
  suggested?: number;
}

export function EntrySheet({ open, onClose, account, entry, suggested }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={entry ? 'Edit balance' : `Update ${account.name}`}>
      {open && <EntryForm account={account} entry={entry} suggested={suggested} onDone={onClose} />}
    </Sheet>
  );
}

function EntryForm({ account, entry, suggested, onDone }: { account: Account; entry?: BalanceEntry; suggested?: number; onDone: () => void }) {
  const s = useServices();
  const { today } = useData();
  const toast = useToast();
  const [date, setDate] = useState(entry?.date ?? today);
  const [amount, setAmount] = useState(entry ? toInputString(entry.amount) : suggested !== undefined ? toInputString(suggested) : '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const minor = parseAmount(amount);
      if (minor === null) throw new Error('Enter a balance');
      const input = { accountId: account.id, date, amount: minor, note };
      if (entry) await s.balances.update(entry.id, input);
      else await s.balances.record(input);
      toast('Balance saved');
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async () => {
    if (!entry) return;
    if (!confirmDelete) return setConfirmDelete(true);
    await s.balances.delete(entry.id);
    toast('Balance deleted');
    onDone();
  };

  return (
    <form onSubmit={submit} className="form" noValidate>
      <label className="field">
        <span className="field-label">Balance</span>
        <MoneyInput
          data-autofocus
          value={amount}
          onChange={setAmount}
          onFocus={(e) => e.currentTarget.select()}
          invalid={!!error}
          className="money-input-lg"
        />
      </label>
      <label className="field">
        <span className="field-label">Date</span>
        <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label className="field">
        <span className="field-label">
          Note <span className="optional">optional</span>
        </span>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. after annual bonus" maxLength={120} />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-block">Save balance</button>
      {entry && (
        <button type="button" className={`btn btn-block ${confirmDelete ? 'btn-danger' : 'btn-ghost-danger'}`} onClick={remove}>
          {confirmDelete ? 'Tap again to delete' : 'Delete this balance'}
        </button>
      )}
    </form>
  );
}
