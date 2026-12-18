/**
 * SoundFlow Command — Pro Tools "Bounce -> Orphestra Paywall Room"
 * https://orphestra.io/integrations/soundflow/Orphestra_Bounce_To_Paywall.js
 *
 * Requires: Node.js 18+ and `~/.orphestra/orphestra-drop.mjs`
 * Install CLI once:
 *   mkdir -p ~/.orphestra && curl -fsSL https://orphestra.io/cli/orphestra-drop.mjs -o ~/.orphestra/orphestra-drop.mjs
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

function findNewestAudioFile(folderPath) {
  if (!folderPath || !fs.existsSync(folderPath)) return null;
  const exts = new Set(['.wav', '.aif', '.aiff', '.flac', '.mp3', '.m4a']);
  let best = null;
  let bestMtime = 0;
  for (const name of fs.readdirSync(folderPath)) {
    const ext = path.extname(name).toLowerCase();
    if (!exts.has(ext)) continue;
    const full = path.join(folderPath, name);
    try {
      const st = fs.statSync(full);
      if (st.isFile() && st.mtimeMs > bestMtime) {
        best = full;
        bestMtime = st.mtimeMs;
      }
    } catch { /* ignore unreadable temp files */ }
  }
  return best;
}

function getActiveProToolsBouncedFolder() {
  try {
    sf.ui.proTools.appActivateMainWindow();
    const docPath = sf.ui.proTools.mainWindow.sessionPath;
    if (docPath) {
      const bounced = path.join(path.dirname(docPath), 'Bounced Files');
      if (fs.existsSync(bounced)) return bounced;
    }
  } catch { /* fall back to picker */ }
  return null;
}

function shellQuote(s) {
  return `'${String(s || '').replace(/'/g, `'\\''`)}'`;
}

function main() {
  const cliPath = path.join(os.homedir(), '.orphestra', 'orphestra-drop.mjs');
  if (!fs.existsSync(cliPath)) {
    sf.interaction.displayDialog({
      title: 'Orphestra Setup Needed',
      prompt: `Install orphestra-drop.mjs first:\n\nmkdir -p ~/.orphestra && curl -fsSL https://orphestra.io/cli/orphestra-drop.mjs -o ~/.orphestra/orphestra-drop.mjs`,
      buttons: ['OK'],
    });
    return;
  }

  let audioPath = findNewestAudioFile(getActiveProToolsBouncedFolder());
  if (!audioPath) {
    const picked = sf.interaction.selectFile({
      prompt: 'Select bounced WAV/AIFF/FLAC/MP3 for Orphestra Paywall Room',
    });
    audioPath = picked && picked.path;
  }
  if (!audioPath) return;

  const confirm = sf.interaction.displayDialog({
    title: 'Orphestra — Send Pro Tools Bounce',
    prompt: `Upload newest bounce?\n\n${path.basename(audioPath)}\n\nEnter price USD below (0 = free tracked link):`,
    defaultAnswer: '350',
    buttons: ['Cancel', 'Upload & Copy Link'],
    defaultButton: 'Upload & Copy Link',
  });
  if (confirm.button !== 'Upload & Copy Link') return;

  const price = Math.max(0, Number(confirm.text) || 0);
  const studio = process.env.ORPHESTRA_STUDIO_NAME || 'Pro Tools Mix Room';
  const apiKey = process.env.ORPHESTRA_API_KEY || '';
  const cmdParts = [
    'node',
    shellQuote(cliPath),
    'send',
    shellQuote(audioPath),
    '--daw', 'pro-tools',
    '--studio', shellQuote(studio),
    '--price', String(price),
    '--pass-fee',
    '--json',
  ];
  if (apiKey) cmdParts.push('--key', shellQuote(apiKey));

  const res = sf.system.exec({ commandLine: cmdParts.join(' ') });
  if (res.exitCode !== 0) {
    throw new Error(`Orphestra upload failed: ${res.standardError || res.result}`);
  }

  const receipt = JSON.parse(res.result);
  sf.clipboard.setText({ text: receipt.clientNote || receipt.shareUrl });
  sf.interaction.displayDialog({
    title: 'Orphestra Room Live',
    prompt: `Watermark: ${receipt.gsw2Token}\nLink copied to clipboard:\n\n${receipt.shareUrl}`,
    buttons: ['Done'],
  });
}

if (typeof sf !== 'undefined') main();
module.exports = { findNewestAudioFile, shellQuote };
