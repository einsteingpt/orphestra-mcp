/**
 * Orphestra Airtable Scripting Extension — Catalog Split Sheets & Studio CPQ Quotes
 *
 * Paste into an Airtable Scripting Extension inside any Songs, Catalog, or Sessions base.
 * Expects a table with fields:
 *   - "Title" (Single line text)
 *   - "Artist / Studio" (Single line text)
 *   - "Writers (Name %)" (e.g. "Julian Vane 50, Kira Sora 50")
 *   - "Orphestra Signing URL" (URL)
 *   - "Terms SHA-256" (Single line text)
 */

const table = base.getTable(cursor.activeTableId || base.tables[0].id);
const record = await input.recordAsync('Pick a song or session row to sync with Orphestra:', table);

if (!record) {
  output.markdown('No record selected.');
} else {
  const trackTitle = record.getCellValueAsString('Title') || 'Untitled Track';
  const artistName = record.getCellValueAsString('Artist / Studio') || 'Studio';
  const rawWriters = (record.getCellValueAsString('Writers (Name %)') || `${artistName} 100`)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const writers = rawWriters.map((entry) => {
    const m = entry.match(/^(.*?)\s+([0-9.]+)%?$/);
    return m ? { name: m[1].trim(), splitPct: Number(m[2]), pro: 'ASCAP' } : { name: entry, splitPct: 100 / rawWriters.length, pro: 'ASCAP' };
  });

  output.markdown(`Validating **100.00% (10,000 bps)** splits & minting **Ed25519** signing link for **${trackTitle}**...`);

  const splitRes = await remoteFetchAsync('https://orphestra.io/api/orphestra/v1/splits/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trackTitle, artistName, writers }),
  });
  const splitJson = await splitRes.json();

  if (!splitJson.valid && !splitJson.validAfterAutoBalance) {
    output.markdown(`Split error: total is **${(splitJson.inputTotalBps / 100).toFixed(2)}%** (must equal 100.00%).`);
  } else {
    const envRes = await remoteFetchAsync('https://orphestra.io/api/orphestra/v1/envelopes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(splitJson.readyRenderOrEnvelopeRequest),
    });
    const envJson = await envRes.json();
    const shareUrl = `https://orphestra.io/e/${envJson.envelope.envelopeId}`;

    const updates = {};
    if (table.fields.some((f) => f.name === 'Orphestra Signing URL')) updates['Orphestra Signing URL'] = shareUrl;
    if (table.fields.some((f) => f.name === 'Terms SHA-256')) updates['Terms SHA-256'] = envJson.envelope.termsSha256;
    if (Object.keys(updates).length > 0) {
      await table.updateRecordAsync(record.id, updates);
    }

    output.markdown(
      `### Locked & Ready\n` +
      `- **Signing Link:** [${shareUrl}](${shareUrl})\n` +
      `- **Vector PDF:** [Download PDF](https://orphestra.io${envJson.pdfUrl})\n` +
      `- **Terms SHA-256:** \`${envJson.envelope.termsSha256}\``
    );
  }
}
