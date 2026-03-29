
# Copilot Instructions: Ghana 5/90 Lottery Predictor

## Overview & Architecture
- **Purpose:** Data-driven dashboard for Ghana NLA 5/90 lottery, providing predictions and live results.
- **Frontend:**
  - `index.html`, `style.css`: UI and responsive layout
  - `script.js`: Prediction logic, fetches results, renders charts
- **Backend:**
  - `netlify/functions/get-results.js`: Netlify serverless function scrapes [nla.com.gh/winning-numbers](https://www.nla.com.gh/winning-numbers) and serves JSON at `/api/results`
- **Data:**
  - `results.json`: Historical draws (main data source)
  - `sample-draws.json`, `theb2blotto.csv`: Import/backup sources
  - `results.json.bak`, `results.json.canonicalized.bak`: Backups
- **Scripts:**
  - `scripts/`: Data normalization, parsing, and validation utilities

## Key Workflows
- **Local Development:**
  - Install [Netlify CLI](https://docs.netlify.com/cli/get-started/): `npm install netlify-cli -g`
  - Start dev server: `netlify dev` (serves frontend, proxies `/api/results`)
  - For Node < 18, install `node-fetch` for compatibility
- **Deployment:**
  - Deploy to Netlify: `netlify deploy --prod`
- **Data Update:**
  - Add/normalize results: edit `results.json`, then run `scripts/normalize_results_names.js`
  - Parse/merge B2B data: `scripts/parse_b2b.js`
  - Validate data: `scripts/test_last_draw.js`
  - Restore from backup if needed

## Project-Specific Patterns
- **Prediction Logic:**
  - Main logic in `script.js` (`updatePredictions`, `apply90AtCenterBonus`)
  - Special rule: If the center number of the latest draw is `90`, apply bonus using previous week's numbers
  - Frequency analysis: Numbers 1–90 scored by historical appearance, weighted by recency
- **Results Fetching:**
  - Frontend fetches `/api/results` (proxied to serverless function)
  - Scraper parses HTML tables; update selectors if NLA site changes
- **Draw/Game Names:**
  - Use normalized names (e.g., `NLA VAG Saturday`) for merging/importing
- **Testing:**
  - Use scripts in `scripts/` for data validation and normalization

## Integration Points
- **External:**
  - NLA results page: [https://www.nla.com.gh/winning-numbers](https://www.nla.com.gh/winning-numbers)
  - Netlify Functions for backend scraping

## Examples & Tips
- **Add a new draw:**
  1. Update `results.json`
  2. Run `scripts/normalize_results_names.js` to ensure naming consistency
- **Debug live results:**
  - Run `netlify dev` and check logs from `netlify/functions/get-results.js`
- **Prediction logic:**
  - See `updatePredictions` and `apply90AtCenterBonus` in `script.js` for main algorithm

## References
- See `README.md` for full setup, workflow, and file structure details
- Key files: `script.js`, `netlify/functions/get-results.js`, `results.json`, `scripts/`
