# Ghana 5/90 Lottery Predictor

Data-driven prediction dashboard for the Ghana National Lottery Authority (NLA) 5/90 game.

> **Disclaimer:** For statistical forecasting purposes only. Lottery is a game of chance.

---

## Features

- **Live Results** – Scrapes the latest winning numbers from [nla.com.gh](https://www.nla.com.gh/winning-numbers) via a Netlify serverless function.
- **Frequency Analysis** – Ranks numbers 1–90 by historical appearance, weighted toward recent draws.
- **90-at-Center Key** – When the latest draw has `90` in the center position, a special bonus is applied using the previous week's numbers.
- **Hot / Cold Chart** – Visual bar chart of the most and least frequent numbers.
- **Mobile-Responsive** – Works on phones, tablets, and desktops.

---

## Project Structure

```
├── index.html                    # Dashboard UI
├── style.css                     # Responsive styles
├── script.js                     # Prediction engine & rendering
├── netlify.toml                  # Netlify build & redirect config
├── netlify/
│   └── functions/
│       └── get-results.js        # Serverless scraper function
└── README.md
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18+ (for built-in `fetch`) or v16+ with `node-fetch`
- [Netlify CLI](https://docs.netlify.com/cli/get-started/)

---

## Getting Started

### 1. Install Netlify CLI

```bash
npm install netlify-cli -g
```

### 2. (Optional) Install node-fetch for Node < 18

```bash
npm init -y
npm install node-fetch
```

### 3. Run Locally

```bash
netlify dev
```

This starts a local dev server (usually at `http://localhost:8888`) that serves the frontend and proxies `/api/results` to the serverless function.

### 4. Deploy to Netlify

```bash
# First time – links to a new or existing Netlify site
netlify init

# Deploy to production
netlify deploy --prod
```

---

## How It Works

### Scraper (`netlify/functions/get-results.js`)

- Fetches `https://www.nla.com.gh/winning-numbers`.
- Parses HTML tables to extract draw name, date, and the five winning numbers.
- Returns JSON at the `/api/results` endpoint (redirected via `netlify.toml`).

### Prediction Engine (`script.js`)

1. **Frequency Scoring** – Each number (1–90) gets a score based on how many times it appears across all scraped draws, weighted by recency.
2. **90-at-Center Bonus** – If the most recent draw has `90` as its third (center) number, the algorithm boosts numbers derived from the previous draw's center and adjacent positions.
3. **Top 5 Selection** – The five highest-scoring numbers are returned, sorted ascending.

---

## Configuration

| File            | Purpose                                        |
| --------------- | ---------------------------------------------- |
| `netlify.toml`  | Redirect `/api/results` → serverless function  |
| `script.js`     | `API_ENDPOINT` constant (default `/api/results`) |

---

## License

MIT
