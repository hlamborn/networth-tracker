# Net Worth Tracker

A simple, private, offline-first app for tracking your savings, investments and pensions month by month.

- Add named accounts of type **Cash**, **Stocks & shares**, **Pension** or **Other**
- Record balances at any date; the **Update** tab lets you do every account in one go each month
- **Summary**: net worth, change this month and over 12 months, a stacked chart by type or by account, allocation, and per-account sparklines
- **Account detail**: chart, full history, and editing or deleting of entries
- Data stays on your device (IndexedDB). Export or import JSON backups from Settings
- Installable on Android (Chrome → ⋮ → *Install app*), works offline, light and dark themes

## Develop
```bash
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN for phone testing)
npm test           # domain + service tests (in-memory and IndexedDB adapters)
npm run build      # production PWA in dist/
npm run preview
```

## Put it on your phone
Every push to `main` runs the tests and deploys to **GitHub Pages** (`.github/workflows/deploy.yml`). One-time setup: repo **Settings → Pages → Source: GitHub Actions**.
Then open `https://<user>.github.io/<repo>/` in Chrome on Android, tap ⋮ → **Install app**, and it runs offline from then on.
See *Security model* in ARCHITECTURE.md.

Optional Play Store / APK route: `npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init && npx cap add android`, then build in Android Studio.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design rationale.
