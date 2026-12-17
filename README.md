# Prediction Markets Starter: Kalshi + Polymarket odds in Python, Node.js, Google Sheets and n8n

Quickstart code for pulling **open Kalshi and Polymarket markets into one normalized list**: implied probability, bid/ask, 24h price change, volume, liquidity, close date and a link, for both venues in a single call.

It uses [`cobaltfern/prediction-markets-feed`](https://apify.com/cobaltfern/prediction-markets-feed), a pay-per-result Apify actor built by **Cobaltfern Tools**. The actor reads each venue's official public API (Kalshi market data API and Polymarket Gamma API). No venue login or venue API key is needed.

## What you need

- An [Apify account](https://console.apify.com/sign-up). The actor runs on your Apify account.
- Your Apify API token: Apify Console, **Settings**, **API & Integrations**.
- Keep the token in an environment variable or script property. Never commit it.

## Cost

Pay per result: **$0.001 per market returned** plus **$0.002 per run**.

| Run | Cost |
|---|---|
| 50 markets | $0.052 |
| 100 markets | $0.102 |
| 1,000 markets | $1.002 |
| Daily sheet refresh of 40 markets, 30 days | about $1.26 |

Markets removed by filters are free. `maxItems` caps how many rows a run can return (and bill).

## One API call

Every example below calls the same synchronous endpoint, which starts the actor and returns the dataset rows as JSON:

```bash
curl -X POST "https://api.apify.com/v2/acts/cobaltfern~prediction-markets-feed/run-sync-get-dataset-items?timeout=300" \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"keywords": ["fed", "bitcoin"], "maxItems": 50}'
```

A run scans both venues and usually takes about 1 to 2 minutes.

### Useful input fields

| Field | Default | What it does |
|---|---|---|
| `sources` | `["kalshi", "polymarket"]` | Pick one venue or both |
| `keywords` / `excludeKeywords` | none | Whole-word, case-insensitive match on question, event, outcome and tags |
| `categories` | all | politics, elections, sports, crypto, economics, finance, tech-science, entertainment, weather-climate, world, health, other |
| `minVolume24h`, `minTotalVolume` | 0 | Drop thin markets |
| `minProbability`, `maxProbability` | 0, 100 | Percent; e.g. 5 and 95 drop near-certain markets |
| `closesWithinDays` | 0 (any) | Only markets closing soon |
| `sortBy` | `volume24h` | volume24h, totalVolume, liquidity, closingSoon, biggestMove24h, newest |
| `maxItems` | 100 | Hard cap on rows returned |
| `stateKey`, `minChangeSinceLastRun` | none, 0 | Name a watch list and return only markets that moved at least N percentage points since the last run with that key |

## Python

Standard library only, Python 3.8+.

```bash
export APIFY_TOKEN=your_apify_api_token
python3 python/fetch_markets.py
python3 python/fetch_markets.py --keywords fed fomc --max-items 100 --csv fed.csv
```

See [`python/fetch_markets.py`](python/fetch_markets.py).

## Node.js

Node.js 18+, no dependencies.

```bash
export APIFY_TOKEN=your_apify_api_token
node node/fetch_markets.mjs
node node/fetch_markets.mjs --keywords bitcoin --max-items 25 --out btc.json
```

See [`node/fetch_markets.mjs`](node/fetch_markets.mjs).

## Google Sheets

[`google-sheets/odds.gs`](google-sheets/odds.gs) is an Apps Script that:

1. Overwrites an **Odds** tab with the latest snapshot (venue, question, probability, 24h change, volume, close date, link).
2. Appends each refresh to a **History** tab so you can chart how a market moved.
3. Can run daily with a time trigger (`createDailyTrigger`).

Store the token in **Project Settings, Script properties** as `APIFY_TOKEN`, not in the code. Step-by-step write-up: [How to Track Prediction Market Odds in Google Sheets](https://dev.to/cobaltfern/how-to-track-prediction-market-odds-in-google-sheets-kalshi-and-polymarket-with-apps-script-1pao).

## n8n

[`n8n/workflow.json`](n8n/workflow.json) is a daily workflow: schedule at 08:00, call the actor with an HTTP Request node, keep markets that moved 5+ points in 24h, then append them to Google Sheets and post a Slack alert.

1. In n8n, create a new workflow and import the file (or paste its contents).
2. On the **Apify: Prediction Markets Feed** node, add a Header Auth credential with name `Authorization` and value `Bearer <your Apify token>`.
3. Pick your spreadsheet in the Google Sheets node and your channel in the Slack node (or delete the node you don't need).

## Sample output

Two real rows (one per venue), trimmed to the fields most people use. Full rows: [`sample-output/markets.sample.json`](sample-output/markets.sample.json).

```json
[
  {
    "venue": "kalshi",
    "marketId": "KXFEDDECISION-27JAN-H0",
    "question": "Will the Federal Reserve Hike rates by 0bps at their January 2027 meeting?",
    "outcomeLabel": "Fed maintains rate",
    "category": "economics",
    "probability": 0.195,
    "yesBid": 0.19,
    "yesAsk": 0.2,
    "priceChange24h": -0.04,
    "volume24h": 211909.65,
    "volumeUnit": "contracts",
    "closeTime": "2027-01-27T18:59:00.000Z",
    "url": "https://kalshi.com/markets/kxfeddecision"
  },
  {
    "venue": "polymarket",
    "marketId": "3215013",
    "question": "Will the Fed increase interest rates by 25 bps after the January 2027 meeting?",
    "outcomeLabel": "25 bps increase",
    "category": "economics",
    "probability": 0.785,
    "yesBid": 0.78,
    "yesAsk": 0.79,
    "priceChange24h": 0.01,
    "volume24h": 568594.87,
    "volumeUnit": "usd",
    "liquidityUsd": 505009.31,
    "closeTime": "2027-01-28T04:59:00.000Z",
    "url": "https://polymarket.com/event/fed-decision-in-january-20260729233815502/will-the-fed-increase-interest-rates-by-25-bps-after-the-january-2027-meeting-20260729233815506"
  }
]
```

Other fields in each row: `eventTitle`, `outcomes`, `lastPrice`, `spread`, `totalVolume`, `openInterest` (Kalshi), `tags`, `openTime`, `status`, `apiUrl`, `attribution`, `scrapedAt`.

**Comparing venues:** `probability` is on the same 0 to 1 scale for both venues. Volume is not: Kalshi reports contracts, Polymarket reports USD, so use `volumeUnit` and don't add the two together. The two venues also word the same question differently (see the sample), so match markets across venues by meaning, not by exact text.

## Notes

- Snapshots only: each run is a point in time. Schedule runs to build a history.
- Market data is informational and can lag the venues' own sites by a short time.
- Not affiliated with Kalshi or Polymarket.

## About

Built and maintained by **Cobaltfern Tools**. Actor page: https://apify.com/cobaltfern/prediction-markets-feed. More background: [Kalshi vs Polymarket Odds API](https://dev.to/cobaltfern/kalshi-vs-polymarket-odds-api-get-both-venues-in-one-normalized-call-17dd).

## License

[MIT](LICENSE), copyright Cobaltfern Tools.
