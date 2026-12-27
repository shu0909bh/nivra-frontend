# Nivra · Indian stock research

A responsive React dashboard for NSE stocks. Explore interactive candlestick charts in rupees, compare four companies, review machine learning price forecasts against a baseline, and test strategies with historical data.

## Public CSV analysis

On [stockorc.in](https://stockorc.in) import one stock per CSV. Date and Close are required, Open enables the strategy test, and adding High and Low enables candlesticks. Volume is optional. Use rupees and completed trading sessions. The browser fits a ridge regression on up to 500 rows and evaluates 60 historical predictions for each selected horizon. A forecast needs at least 200 daily prices. Files are processed in memory and never uploaded to the server.

The Upstox terminal uses the owner's private credentials on the backend. A single owner can enrol with the initial setup code in Render. All broker requests require owner authentication in the hosted version.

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

The Home, Markets, Terminal, Compare, Backtest and Watchlist routes use hash navigation. Ctrl+K or / opens search. Esc closes panels. The hero supports pausing and system reduced motion. Guest favourites and horizontal chart marks live in browser storage. Signed-in watchlists and alerts use the API. JWTs remain in tab memory.

The gold mark is in public/nivra.png with a WebP version at public/mark.webp. The mountain background is public/summit.webp. DM Sans, Instrument Serif and JetBrains Mono ship through Fontsource packages.
