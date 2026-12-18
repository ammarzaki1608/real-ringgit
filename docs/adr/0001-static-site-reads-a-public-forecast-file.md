# The web site is static and reads a public forecast file

The public site in `web/` is a static React build on GitHub Pages. It downloads the monthly forecast file from a public Cloud Storage bucket and does the household maths in the browser. The FastAPI service is called only by the chatbot. We chose this because the API scales to zero to keep the bill near RM0, so going through it meant a 20-second cold start on every first visit. Keeping it warm costs about RM300 a month, while a static site opens in about a second for RM0. The forecasts are public DOSM statistics, so the file holds nothing private.

## Consequences

- The budget maths exists twice: `app/streamlit/budget.py` (the reference) and `web/src/budget.ts`. Both must pass the shared golden cases in `web/src/golden.json`, generated from the Python by `web/scripts/make_golden.py`.
- A new forecast reaches the site without a redeploy: the pipeline overwrites the public file on the 3rd.
- Spending profiles never leave the browser, except the summary numbers that go with a chatbot question.
