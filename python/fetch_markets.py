#!/usr/bin/env python3
"""Fetch Kalshi + Polymarket odds in one normalized list via cobaltfern/prediction-markets-feed.

Usage:
    export APIFY_TOKEN=your_apify_api_token
    python3 fetch_markets.py                      # Fed + bitcoin markets, up to 50
    python3 fetch_markets.py --keywords fed fomc --max-items 100 --csv fed.csv

Standard library only (Python 3.8+). Built by Cobaltfern Tools.
Actor: https://apify.com/cobaltfern/prediction-markets-feed
"""
import argparse
import csv
import json
import os
import sys
import urllib.error
import urllib.request

ENDPOINT = (
    "https://api.apify.com/v2/acts/cobaltfern~prediction-markets-feed"
    "/run-sync-get-dataset-items?timeout=300&format=json"
)

COLUMNS = [
    "venue", "question", "outcomeLabel", "probability", "yesBid", "yesAsk",
    "priceChange24h", "volume24h", "volumeUnit", "closeTime", "category", "url",
]


def fetch_markets(run_input, token, timeout=320):
    req = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(run_input).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            return json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", "replace")[:500]
        raise SystemExit("Apify API error {}: {}".format(err.code, detail))


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--keywords", nargs="*", default=["fed", "bitcoin"],
                        help="whole-word keywords (default: fed bitcoin)")
    parser.add_argument("--sources", nargs="*", default=["kalshi", "polymarket"],
                        choices=["kalshi", "polymarket"])
    parser.add_argument("--max-items", type=int, default=50)
    parser.add_argument("--sort-by", default="volume24h",
                        choices=["volume24h", "totalVolume", "liquidity", "closingSoon",
                                 "biggestMove24h", "newest"])
    parser.add_argument("--csv", help="also write the rows to this CSV file")
    parser.add_argument("--json", dest="json_out", help="write the raw JSON rows to this file")
    args = parser.parse_args()

    token = os.environ.get("APIFY_TOKEN")
    if not token:
        sys.exit("Set APIFY_TOKEN first (Apify Console > Settings > API & Integrations).")

    run_input = {
        "sources": args.sources,
        "keywords": args.keywords,
        "maxItems": args.max_items,
        "sortBy": args.sort_by,
    }
    rows = fetch_markets(run_input, token)
    rows = [r for r in rows if isinstance(r, dict) and r.get("question")]

    for r in rows:
        prob = r.get("probability")
        pct = "{:5.1f}%".format(prob * 100) if isinstance(prob, (int, float)) else "   n/a"
        change = r.get("priceChange24h")
        chg = "{:+.1f} pts".format(change * 100) if isinstance(change, (int, float)) else ""
        label = " / " + r["outcomeLabel"] if r.get("outcomeLabel") else ""
        print("{:<10} {}  {:<10} {}{}".format(r.get("venue", ""), pct, chg, r["question"], label))
    print("{} markets".format(len(rows)), file=sys.stderr)

    if args.csv:
        with open(args.csv, "w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=COLUMNS, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as fh:
            json.dump(rows, fh, indent=2)


if __name__ == "__main__":
    main()
