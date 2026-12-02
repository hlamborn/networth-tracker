import { useState } from 'react';
import type { Account, AccountType } from '../../domain/types';
import { ACCOUNT_TYPES } from '../../domain/types';
import { useServices, useTheme } from '../AppProviders';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

interface Props {
  open: boolean;
  onClose: () => void;
  account?: Account;
  onCreated?: (a: Account) => void;
}

export function AccountFormSheet({ open, onClose, account, onCreated }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={account ? 'Edit account' : 'New account'}>
      {open && <AccountForm account={account} onDone={onClose} onCreated={onCreated} />}
    </Sheet>
  );
}

function AccountForm({ account, onDone, onCreated }: { account?: Account; onDone: () => void; onCreated?: (a: Account) => void }) {
  const s = useServices();
  const toast = useToast();
  const { typeColor } = useTheme();
  const [name, setName] = useState(account?.name ?? '');
  const [provider, setProvider] = useState(account?.provider ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'cash');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (account) {
        await s.accounts.update(account.id, { name, provider, type });
        toast('Account updated');
      } else {
        const created = await s.accounts.create({ name, provider, type });
        toast(`${created.name} added`);
        onCreated?.(created);
      }
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="form" noValidate>
      <label className="field">
        <span className="field-label">Name</span>
        <input
          data-autofocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Stocks & Shares ISA"
          maxLength={60}
          autoCapitalize="sentences"
          required
        />
      </label>
      <label className="field">
        <span className="field-label">
          Provider <span className="optional">optional</span>
        </span>
        <input value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="e.g. Vanguard" maxLength={40} />
      </label>
      <fieldset className="field">
        <legend className="field-label">Type</legend>
        <div className="type-grid">
          {ACCOUNT_TYPES.map((t) => (
            <label key={t.id} className={`type-option ${type === t.id ? 'selected' : ''}`}>
              <input type="radio" name="type" value={t.id} checked={type === t.id} onChange={() => setType(t.id)} />
              <span className="type-dot" style={{ background: typeColor(t.id) }} />
              <span className="type-name">{t.label}</span>
              <span className="type-desc">{t.description}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-block" disabled={busy}>
        {account ? 'Save changes' : 'Add account'}
      </button>
    </form>
  );
}
