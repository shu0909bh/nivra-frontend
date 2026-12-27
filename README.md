# Nivra · Indian stock research

A responsive React dashboard for NSE stocks. Explore interactive candlestick charts in rupees, compare four companies, review machine learning price forecasts against a baseline, and test strategies with historical data.

## Member access

On [stockorc.in](https://stockorc.in) choose Get started to create a member account. Use a username or email to sign in. Production member routes read a dated [historical research basket](https://github.com/shu0909bh/nivra-backend/tree/main/stocks/archive) of 46 equities through 31 August 2026. Prices, movers, validation and threshold checks reflect the archive. The model tests 60 historical outcomes for each selected horizon. ML estimates are for research, with no orders or live performance claims.

The owner signs in through the same form and can manage public member access in Admin panel. Only the provisioned owner can reach the private broker data. Broker tokens stay on the backend.

## Optional CSV analysis

Select Import CSV inside the workspace. Date and Close are required, Open enables strategy testing, and High and Low complete the candlestick data. Use rupees and completed trading sessions. Files are processed in browser memory.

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

API credentials stay in the backend. In development VITE_API_URL defaults to /api. Set VITE_SITE_MODE=public to preview the visitor experience.

Run `npm ci`, `npm run lint` and `npm run build` here for standalone frontend checks. The production output goes to dist. Production uses the Render API origin listed in src/api.js and the content security policy in netlify.toml. Update both if changing the private service.

Dashboard, Markets, Top movers, Charts, ML forecasts, Accuracy, Compare, Backtest, Watchlist, Price alerts, Import CSV and Admin panel have separate hash routes. Ctrl+K or / opens search. Esc closes panels. The hero supports pausing and system reduced motion. Guest favourites and horizontal chart marks live in browser storage. Signed-in watchlists and alerts use the API. JWTs remain in tab memory.

The gold mark is in public/nivra.png with a WebP version at public/mark.webp. The mountain background is public/summit.webp. DM Sans, Instrument Serif and JetBrains Mono ship through Fontsource packages.
