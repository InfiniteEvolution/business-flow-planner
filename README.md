# Business Flow

A static P&L and organization planner. The app is split by responsibility:

- `js/app.js` handles user actions and startup.
- `js/view.js` renders the interface.
- `js/model.js` calculates financial and staffing projections.
- `js/currency.js` contains display-only approximate FX conversions; model amounts remain USD.
- `js/store.js` owns the single application state.
- `js/database.js` persists that state in the browser's IndexedDB.
- `js/defaults.js` contains fictional demo data.

The interface supports dark/light themes, quick currency switching, break-even revenue analysis, six-month cash forecast CSV export, workforce CSV import/export, and downloadable/restorable JSON backups. FX rates are illustrative and are not live quotes. The database is local to each browser profile; visitors can open the same public site, but their data is not shared or uploaded. Do not use shared devices for sensitive planning data.

The site is plain HTML, CSS, and JavaScript modules; it can be served directly by GitHub Pages.
