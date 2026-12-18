/**
 * SoundFlow Command — Pro Tools "Download Client Mix Notes as MIDI Markers"
 * https://orphestra.io/integrations/soundflow/Orphestra_Fetch_Room_Markers.js
 *
 * Downloads client timestamped revision notes from an Orphestra room as a Standard MIDI
 * File (.mid, Format 0 with 0xFF 0x06 Marker meta events) saved straight into your
 * active Pro Tools session folder — ready for File -> Import -> MIDI -> Import Tempo/Markers.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

function extractRoomId(input) {
  const s = String(input || '').trim();
  const urlMatch = s.match(/\/r\/([A-Za-z0-9_-]{3,80})|[?&]room=([A-Za-z0-9_-]{3,80})/);
  if (urlMatch) return urlMatch[1] || urlMatch[2];
  return s.replace(/[^A-Za-z0-9_-]/g, '');
}

function main() {
  const prompt = sf.interaction.displayDialog({
    title: 'Orphestra — Download DAW Markers',
    prompt: 'Paste your Orphestra Room URL (https://orphestra.io/r/deliv_...) or Room ID:',
    defaultAnswer: '',
    buttons: ['Cancel', 'Download MIDI (.mid)'],
    defaultButton: 'Download MIDI (.mid)',
  });
  if (prompt.button !== 'Download MIDI (.mid)') return;

  const roomId = extractRoomId(prompt.text);
  if (!roomId) throw new Error('Enter a valid Orphestra Room ID or URL.');

  let destDir = path.join(os.homedir(), 'Downloads');
  try {
    const docPath = sf.ui.proTools.mainWindow.sessionPath;
    if (docPath) destDir = path.dirname(docPath);
  } catch { /* fallback to Downloads */ }

  const outFile = path.join(destDir, `${roomId}-markers.mid`);
  const url = `https://orphestra.io/api/orphestra/v1/rooms/${encodeURIComponent(roomId)}/markers?format=midi&bpm=120`;
  const res = sf.system.exec({
    commandLine: `curl -fsSL '${url}' -o '${outFile.replace(/'/g, "'\\''")}'`,
  });
  if (res.exitCode !== 0 || !fs.existsSync(outFile)) {
    throw new Error(`Could not download markers for ${roomId}: ${res.standardError || res.result}`);
  }

  sf.interaction.displayDialog({
    title: 'MIDI Markers Ready',
    prompt: `Saved to:\n${outFile}\n\nIn Pro Tools: File -> Import -> MIDI, then keep Markers enabled.`,
    buttons: ['Done'],
  });
}

if (typeof sf !== 'undefined') main();
module.exports = { extractRoomId };
