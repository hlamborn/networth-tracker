# Architecture

## Requirements → decisions

| Requirement | Decision |
|---|---|
| Works on mobile / Android | **Installable PWA** (standalone, offline, home-screen icon). Can be wrapped with Capacitor for a Play Store APK later, same codebase. |
| Store data between sessions | **IndexedDB** via Dexie, with `navigator.storage.persist()` to opt out of eviction, plus JSON export/import backups. |
| Simple, professional, fluid UX | React + TypeScript, mobile-first CSS, bottom sheets, back-button aware, light/dark themes, 60 fps CSS transitions. |
| Track cash / stocks & shares / pension over time | Point-in-time **balance snapshots** per account; monthly timeline computed with carry-forward. |
| Charts per account and overall | Stacked area (by type or by account) + per-account area chart + sparklines. |

### Why TypeScript + React PWA (and not native Kotlin, Flutter or React Native)?
- **Single user, manual entry, no device APIs needed.** Native buys nothing here, and app-store distribution adds friction.
- **One codebase on every device**: Android, iOS, desktop browser.
- **Type safety end to end**, with a mature ecosystem for charts and storage.
- **Escape hatch**: Capacitor can wrap the exact same build as a native Android app if Play Store distribution is ever wanted.

### Why no server backend?
Financial data is sensitive and the app is single-user. A server would add hosting, authentication, cost and attack surface for no functional gain. The "backend" is a **local-first storage adapter behind interfaces**, so adding cloud sync later means writing one new adapter, not a rewrite.

## Layers (ports & adapters / clean architecture)

```
 ui/            React pages & components  ──depends on──▶ application (services) + domain (read models)
 application/   Use-case services + ports (interfaces)    ──depends on──▶ domain
 domain/        Entities, value rules, pure calculations  (no dependencies)
 infrastructure/ Dexie (IndexedDB) + in-memory adapters   ──implements──▶ application ports
 container.ts   Composition root: the only place that wires adapters into services
```

Dependencies always point inward. The domain has no idea React or IndexedDB exist.

## SOLID, concretely

- **S: single responsibility.** `AccountService` handles account lifecycle, `BalanceService` handles snapshots, `BackupService` handles export/import and `SettingsService` handles preferences. `portfolio.ts` only calculates.
- **O: open/closed.** New account types are one entry in `ACCOUNT_TYPES`. New storage (such as cloud sync) is a new adapter, with no change to services.
- **L: Liskov substitution.** The *same* test suite runs against the in-memory and IndexedDB adapters (`tests/services.test.ts`).
- **I: interface segregation.** There are small separate ports (`AccountRepository`, `BalanceRepository`, `SettingsRepository`, `UnitOfWork`, `Clock`, `IdGenerator`), and each service takes only what it uses.
- **D: dependency inversion.** Services depend on interfaces and receive them through constructors; `container.ts` and `main.tsx` choose the concrete implementations.

## Domain rules
- Money is stored as **integer minor units** (pence), so there is no floating-point drift.
- **One snapshot per account per date**: recording again on the same date overwrites (upsert).
- **Carry-forward**: between snapshots an account holds its last known value. Before its first snapshot it contributes nothing.
- The monthly timeline takes values **at month end**, or at today for the current month.
- Closing an account: record a final 0, then **archive** it. History stays accurate, and the account leaves the update form.
- Writes that touch several records (bulk update, cascade delete, import) run in a **unit of work** (an IndexedDB transaction).

## Data model (IndexedDB v1)
- `accounts`: `id, name, type, provider?, archived, createdAt`
- `entries`: `id, accountId, date (YYYY-MM-DD), amount (minor units), note?`, with a unique index on `[accountId+date]`
- `kv`: settings (`currency`, `theme`)

Schema changes must add `this.version(n).stores(...).upgrade(...)` in `infrastructure/dexie.ts`.

## Future extensions (already accommodated by the design)
- Cloud sync / multi-device: implement the repository ports against a sync backend (Supabase, Firebase, or CouchDB/PouchDB).
- Contributions vs growth: add a `contribution` field to `BalanceEntry` and a calculation in `portfolio.ts`.
- Targets/goals, CSV import: new services; the UI composes them.

## Security model
- **Your data never leaves your device.** There is no server, account, analytics or third-party code. The public website only hosts the app's code. Each visitor's data lives in their own browser storage.
- **Content Security Policy** (added at build time): scripts only from the app's own site, network requests only to the app's own site, and no plugins, `<base>` or form posts. Even injected code could not send data elsewhere.
- **Hosted code integrity**: the code lives in a public GitHub repo and deploys through GitHub Actions. Actions are pinned to commit SHAs, the workflow token defaults to read-only, `npm ci --ignore-scripts` blocks install-time scripts, and the build fails on any known vulnerability in shipped dependencies. Dependabot proposes updates weekly.
- **The real trust anchor is your GitHub account.** Anyone who controls it could publish a modified app. Enable two-factor authentication, and only merge changes you understand.
- **Device security**: anyone who can unlock your phone and open your browser can see the data, the same as any unencrypted local app. Rely on the phone's lock screen. Exported backups are plain JSON, so store them somewhere private.
- **Dev-only advisories**: the remaining `npm audit` findings (`glob`/`minimatch`) are in the build-time offline-caching tool, which only scans this project's own build output. They aren't shipped.
