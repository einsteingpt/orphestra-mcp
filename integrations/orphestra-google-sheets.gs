/**
 * Orphestra Google Sheets Apps Script — Royalty Split Validator & Studio Quote Generator
 *
 * Setup: Extensions -> Apps Script -> Paste & Save.
 * Provides:
 *   1. Custom Formula: =ORPHESTRA_VALIDATE_SPLITS("Nocturne", "Julian 50, Kira 50", 4)
 *   2. Sheet Menu: Orphestra Studio -> Mint Ed25519 Split Link for Active Row
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Orphestra Studio')
    .addItem('Mint Ed25519 Split Sheet Link for Active Row', 'orphestraMintSplitForActiveRow')
    .addItem('Create Music CPQ Quote Link for Active Row', 'orphestraCreateQuoteForActiveRow')
    .addToUi();
}

/**
 * Validates songwriter splits to exact 10,000 basis points (100.00%) + SoundExchange 45% LOD conversion.
 * @customfunction
 */
function ORPHESTRA_VALIDATE_SPLITS(trackTitle, writersCsv, masterPointsPct) {
  var entries = String(writersCsv || '').split(',');
  var writers = [];
  for (var i = 0; i < entries.length; i++) {
    var trimmed = entries[i].trim();
    if (!trimmed) continue;
    var m = trimmed.match(/^(.*?)\s+([0-9.]+)%?$/);
    if (m) writers.push({ name: m[1].trim(), splitPct: Number(m[2]), pro: 'ASCAP' });
  }
  if (!writers.length) return 'Enter writers as "Name 50, Name 50"';
  var res = UrlFetchApp.fetch('https://orphestra.io/api/orphestra/v1/splits/validate', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      trackTitle: String(trackTitle || 'Untitled'),
      masterPointsPct: Number(masterPointsPct || 0),
      writers: writers,
    }),
    muteHttpExceptions: true,
  });
  var data = JSON.parse(res.getContentText());
  if (!data.valid && !data.validAfterAutoBalance) {
    return 'INVALID (' + (data.inputTotalBps / 100).toFixed(2) + '% != 100.00%)';
  }
  var sx = data.masterRoyaltyAndSoundExchange
    ? ' · SX LOD ' + data.masterRoyaltyAndSoundExchange.soundExchangeFeaturedArtistPoolConversionPct + '%'
    : '';
  return '100.00% VERIFIED (10,000 bps)' + sx + ' · SHA ' + String(data.termsSha256).slice(0, 10);
}

function orphestraMintSplitForActiveRow() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var row = sheet.getActiveRange().getRow();
  var trackTitle = String(sheet.getRange(row, 1).getValue() || 'Untitled Track');
  var writersCsv = String(sheet.getRange(row, 2).getValue() || 'Writer A 50, Writer B 50');
  var entries = writersCsv.split(',');
  var writers = [];
  for (var i = 0; i < entries.length; i++) {
    var m = entries[i].trim().match(/^(.*?)\s+([0-9.]+)%?$/);
    if (m) writers.push({ name: m[1].trim(), splitPct: Number(m[2]), pro: 'ASCAP' });
  }
  var envRes = UrlFetchApp.fetch('https://orphestra.io/api/orphestra/v1/envelopes', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      docType: 'split_lod',
      payload: { writers: writers, delivery: { trackTitle: trackTitle, artistName: (writers[0] && writers[0].name) || 'Studio' } },
    }),
  });
  var envData = JSON.parse(envRes.getContentText());
  sheet.getRange(row, 3).setValue('https://orphestra.io/e/' + envData.envelope.envelopeId);
}

function orphestraCreateQuoteForActiveRow() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var row = sheet.getActiveRange().getRow();
  var projectTitle = String(sheet.getRange(row, 1).getValue() || 'Studio Mix Session');
  var clientName = String(sheet.getRange(row, 2).getValue() || 'Client Artist');
  var baseFeeUsd = Number(sheet.getRange(row, 3).getValue() || 500);
  var res = UrlFetchApp.fetch('https://orphestra.io/api/orphestra/v1/deals', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ dealType: 'mix_master_cpq', projectTitle: projectTitle, clientName: clientName, baseFeeUsd: baseFeeUsd }),
  });
  var data = JSON.parse(res.getContentText());
  sheet.getRange(row, 4).setValue(data.shortShareUrl);
}
