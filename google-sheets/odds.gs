// Google Sheets: pull Kalshi + Polymarket odds with Apps Script.
// 1. Create tabs named "Odds" and "History".
// 2. Extensions > Apps Script, paste this file.
// 3. Project Settings > Script properties: add APIFY_TOKEN = your Apify API token.
// 4. Run refreshOdds once and approve permissions; run createDailyTrigger once to refresh daily.
// Built by Cobaltfern Tools. Actor: https://apify.com/cobaltfern/prediction-markets-feed

const ACTOR = "cobaltfern~prediction-markets-feed";

const INPUT = {
  keywords: ["fed", "rate cut", "bitcoin"],
  minVolume24h: 1000,
  sortBy: "volume24h",
  maxItems: 40,
};

function refreshOdds() {
  const token = PropertiesService.getScriptProperties().getProperty("APIFY_TOKEN");
  const url = "https://api.apify.com/v2/acts/" + ACTOR + "/run-sync-get-dataset-items?timeout=300";
  const res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + token },
    payload: JSON.stringify(INPUT),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() >= 300) {
    throw new Error("Apify returned " + res.getResponseCode() + ": " + res.getContentText().slice(0, 300));
  }
  const markets = JSON.parse(res.getContentText()).filter(function (m) { return m && m.question; });
  const now = new Date();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Odds tab: overwrite with the latest snapshot
  const header = ["Venue", "Question", "Outcome", "Probability", "24h change", "24h volume", "Volume unit", "Closes", "Link"];
  const rows = markets.map(function (m) {
    return [m.venue, m.question, m.outcomeLabel || "", m.probability, m.priceChange24h, m.volume24h, m.volumeUnit, m.closeTime, m.url];
  });
  const odds = ss.getSheetByName("Odds");
  odds.clearContents();
  odds.getRange(1, 1, 1, header.length).setValues([header]);
  if (rows.length) odds.getRange(2, 1, rows.length, header.length).setValues(rows);
  odds.getRange(2, 4, Math.max(rows.length, 1), 2).setNumberFormat("0.0%");

  // History tab: append one row per market
  const history = ss.getSheetByName("History");
  const hist = markets.map(function (m) { return [now, m.venue, m.marketId, m.question, m.probability]; });
  if (hist.length) history.getRange(history.getLastRow() + 1, 1, hist.length, 5).setValues(hist);
}

function createDailyTrigger() {
  ScriptApp.newTrigger("refreshOdds").timeBased().everyDays(1).atHour(8).create();
}
