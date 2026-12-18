# Real Ringgit web site

The phone-first site: how much more a household's own monthly spending will cost, worked out in the browser from the public forecast file. Why it's built this way: [docs/adr/0001](../docs/adr/0001-static-site-reads-a-public-forecast-file.md). Words: [GLOSSARY.md](../GLOSSARY.md).

```bash
cd web
npm install
# a local copy of the forecast file for testing (about 650 KB, not committed)
gcloud storage cp gs://modular-rush-495414-i2-ml-artifacts/forecasts/latest.json public/dev-forecasts.json
npm run dev        # http://localhost:5173/real-ringgit/
npm test           # budget maths and saved links must match the Python reference
npm run build
```

The budget maths is ported from `app/streamlit/budget.py`. After changing the Python, regenerate the golden cases and commit them together: `python web/scripts/make_golden.py`. CI fails if they are stale.

The home-screen icons in `public/icons/` are drawn by `python web/scripts/make_icons.py` (needs Pillow and `npm install` first, for the font). `public/sw.js` keeps the last page and forecasts on the phone so the installed app opens offline; bump its `CACHE` name if you ever change how it caches.

**Visit counts** (GoatCounter, no cookies) are off until `VITE_GOATCOUNTER` is set at build time, for example in `web/.env.production`: `VITE_GOATCOUNTER=https://<your-code>.goatcounter.com/count`. Only the page path and three events are sent (`budget-saved`, `summary-shared`, `returned-after-update`), never the address's query string.

**The assistant** calls the live API only in the built site. `npm run dev` points it at `http://localhost:8080`, so trying the page never spends Gemini quota.
