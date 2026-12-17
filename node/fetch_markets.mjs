#!/usr/bin/env node
// Fetch Kalshi + Polymarket odds in one normalized list via cobaltfern/prediction-markets-feed.
//
//   export APIFY_TOKEN=your_apify_api_token
//   node fetch_markets.mjs                         # Fed + bitcoin markets, up to 50
//   node fetch_markets.mjs --keywords fed fomc --max-items 100 --out fed.json
//
// Node.js 18+ (built-in fetch), no dependencies. Built by Cobaltfern Tools.
// Actor: https://apify.com/cobaltfern/prediction-markets-feed
import { writeFile } from "node:fs/promises";

const ENDPOINT =
  "https://api.apify.com/v2/acts/cobaltfern~prediction-markets-feed/run-sync-get-dataset-items?timeout=300&format=json";

function parseArgs(argv) {
  const opts = { keywords: ["fed", "bitcoin"], sources: ["kalshi", "polymarket"], maxItems: 50, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const collect = () => {
      const vals = [];
      while (argv[i + 1] && !argv[i + 1].startsWith("--")) vals.push(argv[++i]);
      return vals;
    };
    if (a === "--keywords") opts.keywords = collect();
    else if (a === "--sources") opts.sources = collect();
    else if (a === "--max-items") opts.maxItems = Number(argv[++i]);
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--help" || a === "-h") {
      console.log("node fetch_markets.mjs [--keywords k1 k2] [--sources kalshi polymarket] [--max-items 50] [--out file.json]");
      process.exit(0);
    }
  }
  return opts;
}

const token = process.env.APIFY_TOKEN;
if (!token) {
  console.error("Set APIFY_TOKEN first (Apify Console > Settings > API & Integrations).");
  process.exit(1);
}

const opts = parseArgs(process.argv.slice(2));
const res = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
  body: JSON.stringify({
    sources: opts.sources,
    keywords: opts.keywords,
    maxItems: opts.maxItems,
    sortBy: "volume24h",
  }),
});

if (!res.ok) {
  console.error("Apify API error " + res.status + ": " + (await res.text()).slice(0, 500));
  process.exit(1);
}

const rows = (await res.json()).filter((r) => r && typeof r.question === "string");
for (const r of rows) {
  const pct = typeof r.probability === "number" ? (r.probability * 100).toFixed(1).padStart(5) + "%" : "  n/a";
  const chg = typeof r.priceChange24h === "number"
    ? ((r.priceChange24h >= 0 ? "+" : "") + (r.priceChange24h * 100).toFixed(1) + " pts").padEnd(10)
    : "".padEnd(10);
  const label = r.outcomeLabel ? " / " + r.outcomeLabel : "";
  console.log(String(r.venue).padEnd(10) + " " + pct + "  " + chg + " " + r.question + label);
}
console.error(rows.length + " markets");

if (opts.out) await writeFile(opts.out, JSON.stringify(rows, null, 2));
