# Nivra · Indian stock research

A responsive React dashboard for NSE stocks. Explore interactive candlestick charts in rupees, compare four companies, review machine learning price forecasts against a baseline, and test strategies with historical data.

## Run with Django and PostgreSQL

The [Nivra backend](https://github.com/shu0909bh/nivra-backend) includes the launcher for both repositories. Use Python 3.12 and Node.js 24 in a new Windows PowerShell folder.

```powershell
git clone https://github.com/shu0909bh/nivra-backend.git nivra-backend
git clone https://github.com/shu0909bh/nivra-frontend.git nivra-frontend
cd nivra-backend
py -3.12 start.py
```

Open [Nivra on port 5181](http://127.0.0.1:5181/). React proxies API requests to Django on port 8011. See [the setup guide](https://github.com/shu0909bh/nivra-backend/blob/main/START-HERE.md) for private Upstox access and PostgreSQL details.

## Frontend development

API credentials stay in the backend. `VITE_API_URL` is a public build variable and defaults to `/api`.

Run `npm ci`, `npm run lint` and `npm run build` here for standalone frontend checks. The production output goes to dist. Serve the API on the same origin or set VITE_API_URL when building for a separate backend.

The Home, Markets, Terminal, Compare, Backtest and Watchlist routes use hash navigation. Ctrl+K or / opens search. Esc closes panels. The hero supports pausing and system reduced motion. Guest favourites and horizontal chart marks live in browser storage. Signed-in watchlists and alerts use the API. JWTs remain in tab memory.

The gold mark is in public/nivra.png with a WebP version at public/mark.webp. The mountain background is public/summit.webp. DM Sans, Instrument Serif and JetBrains Mono ship through Fontsource packages.
