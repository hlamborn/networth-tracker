import { useEffect, useRef, useState } from 'react';
import { requestPersistentStorage } from '../../infrastructure/system';
import type { Settings } from '../../domain/types';
import { useData, useServices } from '../AppProviders';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { Segmented } from '../components/Segmented';
import { useToast } from '../components/Toast';
import { CURRENCIES } from '../format';

export function SettingsPage() {
  const s = useServices();
  const { settings, accounts, entries } = useData();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<unknown>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    return undefined;
  }, []);

  const update = (patch: Partial<Settings>) => s.settings.update(patch).catch((e) => toast((e as Error).message, 'error'));

  const exportData = async () => {
    const data = await s.backup.export();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `networth-backup-${data.exportedAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup downloaded');
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPendingImport(JSON.parse(await file.text()));
    } catch {
      toast('That file isn’t valid JSON', 'error');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>Settings</h1>
      </header>

      <section className="card settings">
        <h2 className="section-title">Display</h2>
        <label className="setting">
          <span>Currency</span>
          <select value={settings.currency} onChange={(e) => update({ currency: e.target.value })}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="setting">
          <span>Theme</span>
          <Segmented
            label="Theme"
            value={settings.theme}
            onChange={(theme) => update({ theme })}
            options={[
              { id: 'system', label: 'Auto' },
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
            ]}
          />
        </div>
      </section>

      <section className="card settings">
        <h2 className="section-title">Your data</h2>
        <p className="muted small">
          {accounts.length} accounts · {entries.length} balances. Stored only on this device, never uploaded. Export a backup regularly, or before
          changing phone.
        </p>
        <div className="setting">
          <span>Storage</span>
          {persisted ? (
            <span className="status-ok">Protected from clean-up</span>
          ) : (
            <button
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                const r = await requestPersistentStorage();
                setPersisted(r);
                toast(r ? 'Storage protected' : 'Your browser declined. Installing the app usually allows it.', r ? 'ok' : 'error');
              }}
            >
              Protect storage
            </button>
          )}
        </div>
        <div className="button-row">
          <button className="btn btn-secondary" onClick={exportData}>
            Export backup
          </button>
          <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            Import backup
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
        </div>
      </section>

      <section className="card settings">
        <h2 className="section-title">Danger zone</h2>
        <button className="btn btn-ghost-danger btn-block" onClick={() => setConfirmClear(true)}>
          Delete all data
        </button>
      </section>

      <p className="about">Net Worth · v1.0 · Works offline</p>

      <ConfirmSheet
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        title="Replace all data?"
        confirmLabel="Import and replace"
        danger
        body={<p>Importing replaces all accounts and balances on this device with the backup’s contents. Export first if you want to keep what’s here.</p>}
        onConfirm={async () => {
          try {
            const r = await s.backup.import(pendingImport);
            toast(`Imported ${r.accounts} accounts and ${r.entries} balances`);
          } catch (e) {
            toast((e as Error).message, 'error');
          }
        }}
      />
      <ConfirmSheet
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Delete all data?"
        confirmLabel="Delete everything"
        danger
        body={<p>This permanently removes every account and balance from this device. It can’t be undone.</p>}
        onConfirm={async () => {
          await s.backup.clearAll();
          toast('All data deleted');
        }}
      />
    </div>
  );
}
