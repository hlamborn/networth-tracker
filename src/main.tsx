import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { createServices } from './container';
import {
  DexieAccountRepository,
  DexieBalanceRepository,
  DexieSettingsRepository,
  DexieUnitOfWork,
  FinanceDb,
} from './infrastructure/dexie';
import { requestPersistentStorage, systemClock, uuid } from './infrastructure/system';
import { App } from './ui/App';
import { AppProviders } from './ui/AppProviders';
import { ToastProvider } from './ui/components/Toast';
import './ui/styles.css';

// Composition root: concrete adapters are chosen here and nowhere else.
const db = new FinanceDb();
const services = createServices({
  accounts: new DexieAccountRepository(db),
  balances: new DexieBalanceRepository(db),
  settings: new DexieSettingsRepository(db),
  uow: new DexieUnitOfWork(db),
  clock: systemClock,
  newId: uuid,
});

void requestPersistentStorage();
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders services={services}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </AppProviders>
  </StrictMode>,
);
