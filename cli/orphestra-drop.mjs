#!/usr/bin/env node
/**
 * Orphestra Drop™ — Zero-Dependency DAW Bounce Folder Watcher & Paywall CLI
 * https://orphestra.io/cli/orphestra-drop.mjs
 *
 * Orphestra™ and Orphestra Drop™ are trademarks of Orphestra (U.S. trademark application pending).
 * Third-party DAW names (Pro Tools, Logic Pro, Ableton Live, FL Studio, REAPER) belong to their respective owners.
 *
 * Watches your Pro Tools, Logic Pro, Ableton Live, FL Studio, or Reaper `Bounces/`
 * folder. The moment a new WAV/AIFF/FLAC/MP3 bounce finishes writing to disk,
 * Orphestra Drop uploads it to AES-256 S3 escrow, mints a watermarked preview +
 * Stripe invoice paywall room, copies the client link to your clipboard, and
 * triggers a desktop notification — with zero browser clicks.
 *
 * Requirements: Node.js 18+ (zero npm dependencies).
 *
 * Quick Start:
 *   curl -fsSL https://orphestra.io/cli/orphestra-drop.mjs -o orphestra-drop && chmod +x orphestra-drop
 *   ./orphestra-drop watch ~/Music/Logic/Bounces --studio "Metro Vane Studio" --price 250 --pass-fee
 *   ./orphestra-drop send "./Artist - Final Mix v4.wav" --price 350 --client "Atlantic A&R" --pass-fee
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const AUDIO_EXTENSIONS = new Set(['.wav', '.aiff', '.aif', '.flac', '.mp3', '.m4a']);
const IGNORED_SUFFIXES = ['.asd', '.pkf', '.reapeaks', '.tmp', '.part', '.crdownload', '.ds_store', '.gdoc', '.gsheet', '.gslides', '.icloud', '.download'];
const CLOUD_IGNORED_SEGMENTS = new Set(['.dropbox.cache', '.dropbox', '.trashes', '.trash', '.git', 'node_modules']);

export const DAW_BOUNCE_PRESETS = {
  'logic-pro': {
    id: 'logic-pro',
    daw: 'Apple Logic Pro',
    defaultBouncesDir: path.join(os.homedir(), 'Music/Logic/Bounces'),
    recommendedFormat: '24-bit / 48 kHz Interleaved PCM WAV (Dither: POW-r #1 or None)',
    defaultPriceUsd: 350,
    passFee: true,
    docType: 'invoice_release',
  },
  'pro-tools': {
    id: 'pro-tools',
    daw: 'Avid Pro Tools',
    defaultBouncesDir: path.join(os.homedir(), 'Documents/Pro Tools/Bounced Files'),
    recommendedFormat: '24-bit / 48 kHz BWF (.WAV) Interleaved · -1.0 dBFS True-Peak Ceiling',
    defaultPriceUsd: 450,
    passFee: true,
    docType: 'invoice_release',
  },
  ableton: {
    id: 'ableton',
    daw: 'Ableton Live',
    defaultBouncesDir: path.join(os.homedir(), 'Music/Ableton/Bounces'),
    recommendedFormat: '24-bit / 48 kHz WAV · Triangular Dither OFF for Mastering / ON for Release',
    defaultPriceUsd: 250,
    passFee: true,
    docType: 'beat_license',
  },
  'fl-studio': {
    id: 'fl-studio',
    daw: 'Image-Line FL Studio',
    defaultBouncesDir: path.join(os.homedir(), 'Documents/Image-Line/FL Studio/Projects/Bounces'),
    recommendedFormat: '24-bit Int WAV · 512-Point Sinc Resampling · Split Mixer Tracks for Stems',
    defaultPriceUsd: 150,
    passFee: true,
    docType: 'beat_license',
  },
  reaper: {
    id: 'reaper',
    daw: 'Cockos REAPER',
    defaultBouncesDir: path.join(os.homedir(), 'Music/REAPER Media/Bounces'),
    recommendedFormat: '24-bit / 48 kHz WAV + Embed BWF / ISRC Project Metadata',
    defaultPriceUsd: 350,
    passFee: true,
    docType: 'master_spec',
  },
};

const MIME_BY_EXT = {
  '.wav': 'audio/wav',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff',
  '.flac': 'audio/flac',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
};

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    command: 'help',
    target: '',
    studio: process.env.ORPHESTRA_STUDIO_NAME || 'Studio Session',
    email: process.env.ORPHESTRA_STUDIO_EMAIL || '',
    client: 'Client Approval',
    price: 250,
    passFee: false,
    bitIdentical: true,
    expiresHours: 168,
    apiKey: process.env.ORPHESTRA_API_KEY || '',
    apiBase: (process.env.ORPHESTRA_API_BASE || 'https://orphestra.io/api/orphestra').replace(/\/+$/, ''),
    docType: 'master_spec',
    dawPreset: '',
    markerFormat: 'midi',
    bpm: 120,
    sampleRate: 48000,
    rawText: '',
    envelope: false,
    outPath: '',
    manifestOut: '',
    once: false,
    dryRun: false,
    excludeExisting: false,
    printLaunchAgent: false,
    cloudProvider: 'auto',
    stateFile: '',
    isrc: '',
    copyNote: false,
    clipboard: true,
    notify: true,
    json: false,
  };

  if (args.length === 0) return opts;
  if (['watch', 'watch-cloud', 'watch-session', 'send', 'paperwork', 'quote', 'qc', 'markers', 'presets', 'install-macos-action', 'help', '--help', '-h'].includes(args[0])) {
    opts.command = args[0].startsWith('-') ? 'help' : args[0];
    if (opts.command !== 'help' && args[1] && !args[1].startsWith('--')) {
      opts.target = args[1];
    }
  } else if (!args[0].startsWith('--')) {
    opts.command = 'send';
    opts.target = args[0];
  }

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const next = args[i + 1];
    if (a === '--studio' && next) { opts.studio = next; i++; }
    else if (a === '--email' && next) { opts.email = next; i++; }
    else if (a === '--client' && next) { opts.client = next; i++; }
    else if (a === '--price' && next !== undefined) { opts.price = Math.max(0, Number(next) || 0); i++; }
    else if (a === '--expires-hours' && next) { opts.expiresHours = Number(next) || 168; i++; }
    else if (a === '--key' && next) { opts.apiKey = next; i++; }
    else if (a === '--api-base' && next) { opts.apiBase = next.replace(/\/+$/, ''); i++; }
    else if (a === '--doc' && next) { opts.docType = next; i++; }
    else if (a === '--format' && next) { opts.markerFormat = String(next).toLowerCase(); i++; }
    else if (a === '--bpm' && next) { opts.bpm = Math.max(20, Math.min(300, Number(next) || 120)); i++; }
    else if (a === '--sample-rate' && next) { opts.sampleRate = Math.max(8000, Math.min(384000, Number(next) || 48000)); i++; }
    else if (a === '--text' && next) { opts.rawText = next; i++; }
    else if (a === '--daw' && next) {
      const p = DAW_BOUNCE_PRESETS[String(next).toLowerCase()];
      if (p) {
        opts.dawPreset = p.id;
        if (!args.includes('--price')) opts.price = p.defaultPriceUsd;
        if (!args.includes('--doc')) opts.docType = p.docType;
        opts.passFee = p.passFee;
        if (!opts.target && opts.command === 'watch') opts.target = p.defaultBouncesDir;
      }
      i++;
    }
    else if (a === '--paperwork' && next) { opts.docType = next; opts.autoPaperwork = true; i++; }
    else if (a === '--out' && next) { opts.outPath = next; i++; }
    else if (a === '--manifest-out' && next) { opts.manifestOut = next; i++; }
    else if (a === '--once') { opts.once = true; }
    else if (a === '--dry-run') { opts.dryRun = true; }
    else if (a === '--exclude-existing') { opts.excludeExisting = true; }
    else if (a === '--print-launchagent') { opts.printLaunchAgent = true; }
    else if (a === '--cloud' && next) { opts.cloudProvider = String(next).toLowerCase(); i++; }
    else if (a === '--state-file' && next) { opts.stateFile = next; i++; }
    else if (a === '--isrc' && next) { opts.isrc = next; i++; }
    else if (a === '--envelope') { opts.envelope = true; }
    else if (a === '--pass-fee') { opts.passFee = true; }
    else if (a === '--watermark-master') { opts.bitIdentical = false; }
    else if (a === '--copy-note') { opts.copyNote = true; }
    else if (a === '--no-clipboard') { opts.clipboard = false; }
    else if (a === '--no-notify') { opts.notify = false; }
    else if (a === '--json') { opts.json = true; }
    else if (a === '--help' || a === '-h') { opts.command = 'help'; }
  }
  return opts;
}

function inferMetadataFromBounceFilename(filePath, fallbackStudio, fallbackClient) {
  const ext = path.extname(filePath);
  const rawBase = path.basename(filePath, ext).replace(/[_]+/g, ' ').trim();
  const parts = rawBase.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    return {
      artistName: fallbackStudio !== 'Studio Session' ? fallbackStudio : parts[0].trim(),
      recipientTag: fallbackClient !== 'Client Approval' ? fallbackClient : parts[0].trim(),
      trackTitle: parts.slice(1).join(' — ').trim(),
    };
  }
  return {
    artistName: fallbackStudio,
    recipientTag: fallbackClient,
    trackTitle: rawBase || 'Studio Mix Bounce',
  };
}

function isSupportedBounceFile(filePath) {
  const base = path.basename(filePath);
  if (!base || base.startsWith('.')) return false;
  const lower = base.toLowerCase();
  if (IGNORED_SUFFIXES.some((s) => lower.endsWith(s))) return false;
  return AUDIO_EXTENSIONS.has(path.extname(lower));
}

async function waitForDawBounceToSettle(filePath, settleIntervalMs = 850, maxWaitMs = 90000) {
  const deadline = Date.now() + maxWaitMs;
  let prevSize = -1;
  while (Date.now() < deadline) {
    let st;
    try {
      st = await fs.promises.stat(filePath);
    } catch {
      return false;
    }
    if (st.isFile() && st.size >= 64) {
      if (st.size === prevSize) {
        if (path.extname(filePath).toLowerCase() === '.wav' && st.size >= 44) {
          const fh = await fs.promises.open(filePath, 'r');
          try {
            const hdr = Buffer.alloc(12);
            await fh.read(hdr, 0, 12, 0);
            const isRiff = hdr.toString('ascii', 0, 4) === 'RIFF' && hdr.toString('ascii', 8, 12) === 'WAVE';
            const riffSize = hdr.readUInt32LE(4);
            if (isRiff && riffSize === 0) {
              // DAW is still finalizing RIFF header size
              await new Promise((r) => setTimeout(r, settleIntervalMs));
              continue;
            }
          } finally {
            await fh.close();
          }
        }
        return true;
      }
      prevSize = st.size;
    }
    await new Promise((r) => setTimeout(r, settleIntervalMs));
  }
  return false;
}

function copyToSystemClipboard(text) {
  try {
    if (process.platform === 'darwin') {
      spawnSync('pbcopy', [], { input: text, encoding: 'utf8' });
      return true;
    }
    if (process.platform === 'win32') {
      spawnSync('clip', [], { input: text, encoding: 'utf8' });
      return true;
    }
    const wl = spawnSync('wl-copy', [], { input: text, encoding: 'utf8' });
    if (wl.status === 0) return true;
    const xc = spawnSync('xclip', ['-selection', 'clipboard'], { input: text, encoding: 'utf8' });
    return xc.status === 0;
  } catch {
    return false;
  }
}

function triggerDesktopNotification(title, subtitle) {
  try {
    if (process.platform === 'darwin') {
      const safeTitle = String(title).replace(/["\\]/g, '');
      const safeSub = String(subtitle).replace(/["\\]/g, '');
      spawnSync('osascript', ['-e', `display notification "${safeSub}" with title "${safeTitle}"`]);
    }
  } catch {}
}

function saveLocalManageReceipt(entry) {
  try {
    const dir = path.join(os.homedir(), '.orphestra');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const ledgerPath = path.join(dir, 'rooms.json');
    let list = [];
    if (fs.existsSync(ledgerPath)) {
      list = JSON.parse(fs.readFileSync(ledgerPath, 'utf8')) || [];
    }
    list.unshift(entry);
    fs.writeFileSync(ledgerPath, JSON.stringify(list.slice(0, 250), null, 2), { mode: 0o600 });
  } catch {}
}

function parseLocalWavHeaderSpecs(rawBuf, filename, sha256) {
  const base = {
    filename,
    byteLength: rawBuf.length,
    sha256,
    container: 'Audio Master',
    encodingLabel: '24-bit Linear PCM',
    bitsPerSample: 24,
    sampleRate: 48000,
    sampleRateKhz: '48 kHz',
    channels: 2,
    channelLabel: 'Stereo (2 ch)',
  };
  if (rawBuf.length < 44) return base;
  if (rawBuf.toString('ascii', 0, 4) !== 'RIFF' || rawBuf.toString('ascii', 8, 12) !== 'WAVE') return base;
  let offset = 12;
  let fmtTag = 1;
  let bits = 24;
  let sr = 48000;
  let ch = 2;
  let dataSize = 0;
  while (offset + 8 <= rawBuf.length) {
    const id = rawBuf.toString('ascii', offset, offset + 4);
    const sz = rawBuf.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === 'fmt ' && sz >= 16 && start + 16 <= rawBuf.length) {
      fmtTag = rawBuf.readUInt16LE(start);
      ch = Math.max(1, rawBuf.readUInt16LE(start + 2));
      sr = Math.max(8000, rawBuf.readUInt32LE(start + 4));
      bits = rawBuf.readUInt16LE(start + 14) || 16;
      if (fmtTag === 0xfffe && sz >= 40 && start + 26 <= rawBuf.length) {
        bits = rawBuf.readUInt16LE(start + 18) || bits;
        fmtTag = rawBuf.readUInt16LE(start + 24);
      }
    } else if (id === 'data') {
      dataSize = Math.min(sz, rawBuf.length - start);
    }
    offset = start + sz + (sz % 2);
  }
  const bps = Math.max(1, Math.floor(bits / 8));
  const totalFrames = dataSize > 0 ? Math.floor(dataSize / (bps * ch)) : 0;
  const durSec = sr > 0 ? Number((totalFrames / sr).toFixed(2)) : 0;
  const mins = Math.floor(durSec / 60);
  const secs = (durSec - mins * 60).toFixed(2).padStart(5, '0');
  return {
    filename,
    byteLength: rawBuf.length,
    sha256,
    container: 'RIFF WAVE (.wav)',
    encodingLabel: `${bits}-bit ${fmtTag === 3 ? 'IEEE Float' : 'Linear PCM'}`,
    bitsPerSample: bits,
    sampleRate: sr,
    sampleRateKhz: `${(sr / 1000).toFixed(sr % 1000 === 0 ? 0 : 1)} kHz`,
    channels: ch,
    channelLabel: ch === 1 ? 'Mono (1 ch)' : ch === 2 ? 'Stereo (2 ch)' : `${ch} Channels`,
    totalFrames,
    durationSec: durSec,
    durationFormatted: `${mins}:${secs}`,
  };
}

export async function generateBouncePaperwork(filePath, opts) {
  const absPath = path.resolve(filePath);
  const rawBuf = await fs.promises.readFile(absPath);
  const filename = path.basename(absPath);
  const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
  const meta = inferMetadataFromBounceFilename(absPath, opts.studio, opts.client);
  const specs = parseLocalWavHeaderSpecs(rawBuf, filename, sha256);
  const priceCents = Math.round(Math.max(0, Number(opts.price) || 0) * 100);

  const payload = {
    delivery: {
      trackTitle: meta.trackTitle,
      artistName: meta.artistName,
      senderEmail: opts.email || '',
      recipientTag: meta.recipientTag,
      priceCents,
      checkoutChargeCents: priceCents,
      paymentRequired: priceCents > 0,
      masterUnlocked: priceCents === 0,
      isrc: opts.isrc || '',
      originalSha256: sha256,
    },
    specs,
  };

  if (opts.envelope) {
    const resp = await fetch(`${opts.apiBase}/v1/envelopes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ docType: opts.docType || 'invoice_release', payload }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.envelope) {
      throw new Error(data.error || `Envelope creation failed (HTTP ${resp.status})`);
    }
    const firstSignUrl = data.signerLinks && data.signerLinks[0] ? data.signerLinks[0].shareUrl : '';
    if (opts.clipboard && firstSignUrl) copyToSystemClipboard(firstSignUrl);
    return {
      mode: 'envelope',
      envelopeId: data.envelope.envelopeId,
      termsSha256: data.envelope.termsSha256,
      signerLinks: data.signerLinks,
      pdfUrl: data.pdfUrl,
    };
  }

  const resp = await fetch(`${opts.apiBase}/v1/envelopes/render-pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ docType: opts.docType || 'master_spec', payload, format: 'pdf' }),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || `PDF render failed (HTTP ${resp.status})`);
  }
  const pdfBuf = Buffer.from(await resp.arrayBuffer());
  const outFile =
    opts.outPath
      ? path.resolve(opts.outPath)
      : path.join(path.dirname(absPath), `${path.basename(absPath, path.extname(absPath))}-${opts.docType || 'master_spec'}.pdf`);
  await fs.promises.writeFile(outFile, pdfBuf);
  return {
    mode: 'pdf',
    docType: opts.docType || 'master_spec',
    outFile,
    bytes: pdfBuf.length,
    sha256,
  };
}

export async function mintPaywalledBounce(filePath, opts) {
  const absPath = path.resolve(filePath);
  const rawBuf = await fs.promises.readFile(absPath);
  if (rawBuf.length < 44) {
    throw new Error(`Audio bounce is too small (${rawBuf.length} bytes): ${absPath}`);
  }

  const ext = path.extname(absPath).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || 'audio/wav';
  const filename = path.basename(absPath);
  const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
  const meta = inferMetadataFromBounceFilename(absPath, opts.studio, opts.client);
  const priceCents = Math.round(Math.max(0, Number(opts.price) || 0) * 100);
  const originFromBase = opts.apiBase.replace(/\/api\/orphestra$/, '');

  const authHeaders = opts.apiKey ? { Authorization: `Bearer ${opts.apiKey}` } : {};

  // Step 1: Presign direct S3 upload (supports 65 MB Free / 250 MB Creator Pro & API)
  let s3UploadKey = null;
  const presignResp = await fetch(`${opts.apiBase}/v1/uploads/presign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      filename,
      contentType,
      byteLength: rawBuf.length,
      originUrl: originFromBase,
    }),
  });
  if (presignResp.ok) {
    const presignData = await presignResp.json();
    const putResp = await fetch(presignData.uploadUrl, {
      method: presignData.uploadMethod || 'PUT',
      headers: presignData.requiredHeaders || { 'Content-Type': contentType },
      body: rawBuf,
    });
    if (putResp.ok) {
      s3UploadKey = presignData.uploadKey;
    }
  } else if (rawBuf.length > 50 * 1024 * 1024) {
    const errJson = await presignResp.json().catch(() => ({}));
    throw new Error(errJson.error || `Presign failed with HTTP ${presignResp.status}`);
  }

  // Step 2: Mint watermarked preview + Stripe invoice paywall room
  const createBody = {
    artistName: meta.artistName,
    trackTitle: meta.trackTitle,
    recipientTag: meta.recipientTag,
    senderEmail: opts.email || undefined,
    priceCents,
    passFeeToClient: Boolean(opts.passFee && priceCents > 0),
    preserveBitIdenticalMaster: Boolean(opts.bitIdentical && priceCents > 0),
    protectManagementWithToken: true,
    expiresInHours: opts.expiresHours || 168,
    licenseKey: opts.apiKey || undefined,
    utmSource: 'orphestra_drop_cli',
    utmMedium: 'daw_bounce_watcher',
    originUrl: originFromBase,
    ...(s3UploadKey ? { s3UploadKey } : { audioBase64: rawBuf.toString('base64') }),
  };

  const delivResp = await fetch(`${opts.apiBase}/v1/deliveries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(createBody),
  });
  const delivData = await delivResp.json();
  if (!delivResp.ok || !delivData.success) {
    throw new Error(delivData.error || `Room creation failed (HTTP ${delivResp.status})`);
  }

  const room = delivData.delivery;
  const shareUrl = room.shareUrl || `${originFromBase}/deliver?room=${room.deliveryId}`;
  const chargeUsd = ((room.checkoutChargeCents || room.priceCents || 0) / 100).toFixed(2);
  const clientNote = room.paymentRequired
    ? `Here's the full preview for "${room.trackTitle}" — the uncompressed 24-bit WAV unlocks automatically once the $${chargeUsd} balance is settled: ${shareUrl}`
    : `Here's your private listening link for "${room.trackTitle}": ${shareUrl}`;

  saveLocalManageReceipt({
    createdAt: new Date().toISOString(),
    file: absPath,
    sha256,
    deliveryId: room.deliveryId,
    gsw2Token: room.gsw2Token,
    shareUrl,
    manageToken: delivData.manageToken || null,
  });

  if (opts.clipboard) {
    copyToSystemClipboard(opts.copyNote ? clientNote : shareUrl);
  }
  if (opts.notify) {
    triggerDesktopNotification(
      'Orphestra Paywall Link Copied',
      `${room.trackTitle} (${room.paymentRequired ? '$' + chargeUsd : 'Tracked'}) ready to paste`
    );
  }

  return {
    deliveryId: room.deliveryId,
    trackTitle: room.trackTitle,
    artistName: room.artistName,
    recipientTag: room.recipientTag,
    gsw2Token: room.gsw2Token,
    priceCents: room.priceCents,
    checkoutChargeCents: room.checkoutChargeCents,
    shareUrl,
    clientNote,
    manageToken: delivData.manageToken || null,
    uploadTransport: s3UploadKey ? 'presigned_s3' : 'inline_base64',
  };
}

export async function createBounceQuote(targetOrTitle, opts) {
  let trackTitle = String(targetOrTitle || 'Studio Mix Session').trim();
  let artistName = opts.studio;
  let clientName = opts.client;
  if (fs.existsSync(targetOrTitle)) {
    const meta = inferMetadataFromBounceFilename(path.resolve(targetOrTitle), opts.studio, opts.client);
    trackTitle = meta.trackTitle;
    artistName = meta.artistName;
    clientName = meta.recipientTag;
  }
  const resp = await fetch(`${opts.apiBase}/v1/deals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dealType: 'mix_master_cpq',
      projectTitle: trackTitle,
      studioName: artistName,
      clientName,
      baseFeeUsd: opts.price,
      depositPct: 50,
      senderEmail: opts.email || undefined,
    }),
  });
  const data = await resp.json();
  if (!resp.ok || !data.deal) {
    throw new Error(data.error || `CPQ quote creation failed (HTTP ${resp.status})`);
  }
  if (opts.clipboard && data.shortShareUrl) copyToSystemClipboard(data.shortShareUrl);
  if (opts.notify) {
    triggerDesktopNotification('Orphestra Quote Copied', `${trackTitle} ($${opts.price}) -> ${data.shortShareUrl}`);
  }
  return data;
}

export async function runLocalWavQc(filePath, opts) {
  const absPath = path.resolve(filePath);
  const rawBuf = await fs.promises.readFile(absPath);
  const resp = await fetch(`${opts.apiBase}/v1/audio/inspect?filename=${encodeURIComponent(path.basename(absPath))}`, {
    method: 'POST',
    headers: { 'Content-Type': 'audio/wav' },
    body: rawBuf,
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || `WAV QC failed (HTTP ${resp.status})`);
  return data;
}

export function installMacosFinderQuickAction(scriptPath, opts) {
  if (process.platform !== 'darwin') {
    throw new Error('macOS Finder Quick Action installer requires macOS (darwin).');
  }
  const servicesDir = opts.outPath ? path.resolve(opts.outPath) : path.join(os.homedir(), 'Library/Services');
  const wfDir = path.join(servicesDir, 'Send via Orphestra.workflow/Contents');
  fs.mkdirSync(wfDir, { recursive: true });
  const nodeBin = process.execPath;
  const cliAbs = path.resolve(scriptPath);
  const shellCmd = `for f in "$@"; do "${nodeBin}" "${cliAbs}" send "$f" --studio "${String(opts.studio).replace(/"/g, '')}" --price ${opts.price} --pass-fee; done`;

  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>NSServices</key><array><dict>
    <key>NSMenuItem</key><dict><key>default</key><string>Send via Orphestra</string></dict>
    <key>NSMessage</key><string>runWorkflowAsService</string>
    <key>NSSendFileTypes</key><array><string>public.audio</string></array>
  </dict></array>
</dict></plist>\n`;

  const wflowXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>AMApplicationBuild</key><string>523</string>
  <key>AMApplicationVersion</key><string>2.10</string>
  <key>AMDocumentVersion</key><string>2</string>
  <key>actions</key><array><dict><key>action</key><dict>
    <key>ActionBundlePath</key><string>/System/Library/Automator/Run Shell Script.action</string>
    <key>ActionName</key><string>Run Shell Script</string>
    <key>ActionParameters</key><dict>
      <key>COMMAND_STRING</key><string>${shellCmd.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</string>
      <key>CheckedForUserDefaultShell</key><true/>
      <key>inputMethod</key><integer>1</integer>
      <key>shell</key><string>/bin/zsh</string>
      <key>source</key><string></string>
    </dict>
  </dict></dict></array>
  <key>workflowMetaData</key><dict>
    <key>workflowTypeIdentifier</key><string>com.apple.Automator.servicesMenu</string>
  </dict>
</dict></plist>\n`;

  fs.writeFileSync(path.join(wfDir, 'Info.plist'), infoPlist, 'utf8');
  fs.writeFileSync(path.join(wfDir, 'document.wflow'), wflowXml, 'utf8');
  return { installedWorkflow: path.dirname(wfDir) };
}

function parseRiffWavHeaderQuick(buf) {
  if (!buf || buf.length < 44) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let off = 12;
  while (off + 8 <= buf.length) {
    const cid = buf.toString('ascii', off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (cid === 'fmt ' && sz >= 16 && off + 24 <= buf.length) {
      return {
        audioFormat: buf.readUInt16LE(off + 8),
        channels: buf.readUInt16LE(off + 10),
        sampleRateHz: buf.readUInt32LE(off + 12),
        bitsPerSample: buf.readUInt16LE(off + 22),
      };
    }
    off += 8 + sz + (sz % 2);
  }
  return null;
}

export async function scanSessionAudioFiles(sessionDir, opts = {}) {
  const absRoot = path.resolve(sessionDir);
  const stRoot = await fs.promises.stat(absRoot);
  if (!stRoot.isDirectory()) throw new Error(`Session directory not found: ${absRoot}`);
  const stems = [];

  async function walk(curDir) {
    const entries = await fs.promises.readdir(curDir, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      const full = path.join(curDir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile() && isSupportedBounceFile(full)) {
        const st = await fs.promises.stat(full);
        const buf = await fs.promises.readFile(full);
        const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
        const wavMeta = path.extname(full).toLowerCase() === '.wav' ? parseRiffWavHeaderQuick(buf) : null;
        stems.push({
          relativePath: path.relative(absRoot, full).split(path.sep).join('/'),
          bytes: st.size,
          mtimeUtc: st.mtime.toISOString(),
          sha256,
          ...(wavMeta ? { format: wavMeta } : {}),
        });
      }
    }
  }

  await walk(absRoot);
  stems.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  const sessionRootSha256 = crypto
    .createHash('sha256')
    .update(stems.map((s) => `${s.relativePath}:${s.bytes}:${s.sha256}`).join('\n'))
    .digest('hex');
  const manifest = {
    schema: 'orphestra-session-manifest/1.0',
    sessionDir: path.basename(absRoot),
    studio: opts.studio || 'Studio Session',
    isrc: opts.isrc || '',
    generatedAtUtc: new Date().toISOString(),
    stemsCount: stems.length,
    sessionRootSha256,
    localOnlyZeroUpload: true,
    stems,
  };
  const outFile = opts.manifestOut
    ? path.resolve(opts.manifestOut)
    : path.join(absRoot, '.orphestra-session-manifest.json');
  await fs.promises.writeFile(outFile, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return { manifest, outFile };
}

export function detectCloudSyncFolders(provider = 'auto') {
  const home = os.homedir();
  const candidates = [];
  const wantDropbox = provider === 'auto' || provider === 'dropbox';
  const wantGdrive = provider === 'auto' || provider === 'gdrive' || provider === 'google-drive';

  if (wantDropbox) {
    for (const p of [
      path.join(home, 'Dropbox'),
      path.join(home, 'Library/CloudStorage/Dropbox'),
    ]) {
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
        candidates.push({ provider: 'dropbox', path: p });
      }
    }
  }
  if (wantGdrive) {
    for (const p of [
      path.join(home, 'Google Drive'),
      path.join(home, 'Google Drive/My Drive'),
    ]) {
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
        candidates.push({ provider: 'gdrive', path: p });
      }
    }
    const cloudStorage = path.join(home, 'Library/CloudStorage');
    if (fs.existsSync(cloudStorage)) {
      try {
        for (const name of fs.readdirSync(cloudStorage)) {
          if (/^GoogleDrive-/i.test(name)) {
            const myDrive = path.join(cloudStorage, name, 'My Drive');
            const rootDir = path.join(cloudStorage, name);
            if (fs.existsSync(myDrive) && fs.statSync(myDrive).isDirectory()) {
              candidates.push({ provider: 'gdrive', path: myDrive });
            } else if (fs.existsSync(rootDir) && fs.statSync(rootDir).isDirectory()) {
              candidates.push({ provider: 'gdrive', path: rootDir });
            }
          }
        }
      } catch {}
    }
  }
  const seen = new Set();
  return candidates.filter((c) => {
    const k = path.resolve(c.path);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function isIgnoredCloudPath(fullPath, rootDir) {
  const rel = path.relative(rootDir, fullPath);
  const parts = rel.split(path.sep);
  for (const seg of parts) {
    if (!seg) continue;
    if (CLOUD_IGNORED_SEGMENTS.has(seg.toLowerCase())) return true;
  }
  const base = path.basename(fullPath).toLowerCase();
  if (base === 'icon\r' || base.startsWith('~$') || base.startsWith('.')) return true;
  return false;
}

function loadCloudWatchState(stateFile) {
  const target = stateFile ? path.resolve(stateFile) : path.join(os.homedir(), '.orphestra', 'cloud-watch-state.json');
  try {
    if (fs.existsSync(target)) {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
      return { path: target, hashes: new Set(Array.isArray(parsed.processedSha256) ? parsed.processedSha256 : []) };
    }
  } catch {}
  return { path: target, hashes: new Set() };
}

function saveCloudWatchState(stateObj) {
  fs.mkdirSync(path.dirname(stateObj.path), { recursive: true, mode: 0o700 });
  const arr = Array.from(stateObj.hashes).slice(-2000);
  fs.writeFileSync(stateObj.path, JSON.stringify({ schema: 'orphestra-cloud-watch-state/1.0', updatedAtUtc: new Date().toISOString(), processedSha256: arr }, null, 2) + '\n', { mode: 0o600 });
}

async function listCloudAudioFilesRecursive(rootDir) {
  const out = [];
  async function walk(cur) {
    let entries = [];
    try {
      entries = await fs.promises.readdir(cur, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      if (isIgnoredCloudPath(full, rootDir)) continue;
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile() && isSupportedBounceFile(full)) {
        out.push(full);
      }
    }
  }
  await walk(rootDir);
  return out.sort();
}

export function buildCloudWatchLaunchAgentPlist(scriptPath, targetDirs, opts) {
  const nodeBin = process.execPath;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const args = [
    nodeBin,
    path.resolve(scriptPath),
    'watch-cloud',
    ...(targetDirs[0] ? [targetDirs[0]] : []),
    '--cloud',
    opts.cloudProvider || 'auto',
    '--exclude-existing',
    '--studio',
    opts.studio || 'Studio Session',
    '--price',
    String(opts.price || 350),
  ];
  if (opts.passFee) args.push('--pass-fee');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>io.orphestra.drop.cloudwatch</string>
  <key>ProgramArguments</key><array>
${args.map((a) => `    <string>${esc(a)}</string>`).join('\n')}
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${esc(path.join(os.homedir(), '.orphestra/cloud-watch.out.log'))}</string>
  <key>StandardErrorPath</key><string>${esc(path.join(os.homedir(), '.orphestra/cloud-watch.err.log'))}</string>
</dict></plist>
`;
}

function printHelp() {
  console.log(`
Orphestra Drop™ — Zero-Click DAW Bounce Watcher, Quotes, WAV QC & Paywall CLI
Usage:
  node orphestra-drop.mjs watch                <BouncesFolder> [--daw logic-pro|pro-tools|ableton|fl-studio|reaper] [options]
  node orphestra-drop.mjs watch-cloud          [SyncedCloudFolder] [--cloud auto|dropbox|gdrive] [--exclude-existing] [--dry-run] [--once] [--print-launchagent]
  node orphestra-drop.mjs watch-session        <AudioFilesDir> [--manifest-out <path>] [--once] [--json]
  node orphestra-drop.mjs send                 <AudioFile.wav> [--daw logic-pro|pro-tools|ableton|fl-studio|reaper] [options]
  node orphestra-drop.mjs quote                <AudioFileOrTitle> [--price 500] [--client "Artist"]
  node orphestra-drop.mjs qc                   <AudioFile.wav>
  node orphestra-drop.mjs markers              [NotesFile.txt] [--format midi|reaper_csv|protools_txt|json] [--bpm 120] [--out markers.mid]
  node orphestra-drop.mjs paperwork            <AudioFile.wav> [--doc master_spec|deal_memo|invoice_release|beat_license|split_lod] [--envelope]
  node orphestra-drop.mjs presets              [--json]
  node orphestra-drop.mjs install-macos-action [--studio "My Studio"] [--price 350]

Options:
  --studio <name>       Your studio or engineer name (default: "Studio Session")
  --client <name>       Recipient tag woven into preview watermark (default: inferred from "Client - Song.wav")
  --price <usd>         Invoice amount in USD to unlock master WAV (default: 250; set 0 for tracked promo)
  --pass-fee            Pass processing fee to client checkout so you net 100% of your quote
  --email <addr>        Your studio email for play/payment alerts & optional Stripe bank payouts
  --key <orph_pro_...>  Creator Pro / API key for 1.0% capped escrow fee & 250 MB 24-bit/96 kHz masters
  --copy-note           Copy full ready-to-send client SMS/email sentence instead of bare URL
  --json                Output machine-readable JSON receipt

Orphestra™ and Orphestra Drop™ are trademarks of Orphestra (U.S. trademark application pending).
`);
}

async function runCli() {
  const opts = parseArgs(process.argv);
  if (opts.command === 'presets') {
    if (opts.json) {
      console.log(JSON.stringify({ ok: true, presets: DAW_BOUNCE_PRESETS }, null, 2));
    } else {
      console.log('\nOrphestra Drop™ — Built-In DAW Bounce Presets (--daw <id>):');
      for (const p of Object.values(DAW_BOUNCE_PRESETS)) {
        console.log(`  • ${p.id.padEnd(11)} ${p.daw} -> ${p.defaultBouncesDir} ($${p.defaultPriceUsd} · ${p.docType})`);
      }
      console.log('');
    }
    return;
  }
  if (opts.command === 'help' || (!opts.target && !['install-macos-action', 'markers', 'watch-cloud'].includes(opts.command))) {
    printHelp();
    process.exit(opts.command === 'help' ? 0 : 1);
  }

  if (opts.command === 'markers') {
    let notesText = opts.rawText || '';
    if (!notesText && opts.target && fs.existsSync(opts.target)) {
      notesText = fs.readFileSync(opts.target, 'utf8');
    } else if (!notesText && !process.stdin.isTTY) {
      notesText = fs.readFileSync(0, 'utf8');
    }
    if (!notesText.trim()) {
      console.error('Provide notes via file path, --text "...", or stdin (e.g. pbpaste | node orphestra-drop.mjs markers --format midi).');
      process.exit(1);
    }
    const resp = await fetch(`${opts.apiBase}/v1/rooms/markers/parse-and-export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: notesText,
        format: opts.markerFormat,
        trackTitle: opts.target ? path.basename(opts.target, path.extname(opts.target)) : 'Mix Notes',
        defaultAuthor: opts.client !== 'Client Approval' ? opts.client : 'Client',
        bpm: opts.bpm,
        sampleRate: opts.sampleRate,
      }),
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      throw new Error(`Marker export failed (${resp.status}): ${errTxt}`);
    }
    const ext = opts.markerFormat === 'midi' ? 'mid' : (opts.markerFormat === 'protools_txt' ? 'txt' : (opts.markerFormat === 'json' ? 'json' : 'csv'));
    const outFile = opts.outPath || (opts.markerFormat === 'json' ? '' : path.resolve(`orphestra-markers.${ext}`));
    if (opts.markerFormat === 'json' && !outFile) {
      console.log(await resp.text());
    } else {
      const buf = Buffer.from(await resp.arrayBuffer());
      fs.writeFileSync(outFile, buf);
      const count = resp.headers.get('x-orphestra-marker-count') || '?';
      console.log(opts.json
        ? JSON.stringify({ ok: true, format: opts.markerFormat, markerCount: Number(count) || 0, outFile })
        : `\n✓ Exported ${count} DAW marker(s) (${opts.markerFormat}) -> ${outFile}\n`);
    }
    return;
  }

  if (opts.command === 'install-macos-action') {
    const res = installMacosFinderQuickAction(fileURLToPath(import.meta.url), opts);
    console.log(opts.json ? JSON.stringify(res, null, 2) : `\n✓ Installed macOS Finder Right-Click Quick Action -> ${res.installedWorkflow}\n`);
    return;
  }

  if (opts.command === 'quote') {
    const res = await createBounceQuote(opts.target, opts);
    console.log(opts.json ? JSON.stringify(res, null, 2) : `\n✓ Interactive Music CPQ Quote ready -> ${res.shortShareUrl} (copied to clipboard)\n`);
    return;
  }

  if (opts.command === 'qc') {
    const res = await runLocalWavQc(opts.target, opts);
    console.log(
      opts.json
        ? JSON.stringify(res, null, 2)
        : `\n✓ WAV Technical QC: ${res.bitsPerSample}-bit / ${res.sampleRate} Hz · Apple Digital Masters Ready: ${res.dspQc && res.dspQc.appleDigitalMastersReady ? 'YES' : 'NO'}\n`
    );
    return;
  }

  if (opts.command === 'paperwork') {
    const res = await generateBouncePaperwork(opts.target, opts);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.mode === 'envelope') {
      console.log(`\n✓ Signable envelope created (${res.envelopeId})`);
      (res.signerLinks || []).forEach((l) => console.log(`  ${l.role}: ${l.shareUrl}`));
      console.log(`  Live PDF: ${res.pdfUrl}\n`);
    } else {
      console.log(`\n✓ Generated ${res.docType} PDF (${res.bytes} bytes) -> ${res.outFile}\n`);
    }
    return;
  }

  if (opts.command === 'send') {
    const res = await mintPaywalledBounce(opts.target, opts);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`\n✓ Paywalled room live (${res.gsw2Token}) -> ${res.shareUrl}`);
      if (opts.clipboard) console.log(`  Copied to clipboard! Client message:\n  ${res.clientNote}\n`);
    }
    return;
  }

  if (opts.command === 'watch-session') {
    const sessDir = path.resolve(opts.target);
    const runScan = async () => {
      const res = await scanSessionAudioFiles(sessDir, opts);
      if (opts.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`\n✓ Anchored ${res.manifest.stemsCount} local raw stems (0 uploaded) -> ${res.outFile}`);
        console.log(`  Session Root SHA-256: ${res.manifest.sessionRootSha256}\n`);
      }
      return res;
    };
    await runScan();
    if (opts.once) return;
    let debounceTimer = null;
    console.log(`Watching raw DAW Audio Files recursively: ${sessDir}`);
    try {
      fs.watch(sessDir, { recursive: true }, (_ev, fname) => {
        if (!fname || !isSupportedBounceFile(String(fname))) return;
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          runScan().catch((e) => console.error(`Session scan error: ${e.message}`));
        }, 1200);
      });
    } catch {
      console.log('Recursive fs.watch unavailable on this OS; re-run with --once after recording.');
    }
    return;
  }

  if (opts.command === 'watch-cloud') {
    const detected = opts.target
      ? [{ provider: opts.cloudProvider === 'auto' ? 'custom' : opts.cloudProvider, path: path.resolve(opts.target) }]
      : detectCloudSyncFolders(opts.cloudProvider);
    if (opts.printLaunchAgent) {
      console.log(buildCloudWatchLaunchAgentPlist(fileURLToPath(import.meta.url), detected.map((d) => d.path), opts));
      return;
    }
    const validRoots = detected.filter((d) => fs.existsSync(d.path) && fs.statSync(d.path).isDirectory());
    if (!validRoots.length) {
      const msg = `No synced ${opts.cloudProvider} folder found. Pass a folder path explicitly, e.g. watch-cloud ~/Dropbox/Bounces.`;
      if (opts.json) console.log(JSON.stringify({ ok: false, error: msg, detected: [] }));
      else console.error(msg);
      process.exit(1);
    }

    const stateObj = loadCloudWatchState(opts.stateFile);
    const inFlightPaths = new Set();

    const processCandidate = async (fullPath, rootDir) => {
      if (inFlightPaths.has(fullPath) || isIgnoredCloudPath(fullPath, rootDir) || !isSupportedBounceFile(fullPath)) return null;
      inFlightPaths.add(fullPath);
      try {
        if (!opts.dryRun) {
          const settled = await waitForDawBounceToSettle(fullPath, opts.once ? 150 : 850, opts.once ? 5000 : 90000);
          if (!settled) return null;
        }
        const buf = await fs.promises.readFile(fullPath);
        const hash = crypto.createHash('sha256').update(buf).digest('hex');
        if (stateObj.hashes.has(hash)) return null;
        if (opts.dryRun) {
          return { action: 'would_upload', file: fullPath, bytes: buf.length, sha256: hash };
        }
        const res = await mintPaywalledBounce(fullPath, opts);
        stateObj.hashes.add(hash);
        saveCloudWatchState(stateObj);
        return { action: 'uploaded', file: fullPath, sha256: hash, shareUrl: res.shareUrl, deliveryId: res.deliveryId };
      } finally {
        inFlightPaths.delete(fullPath);
      }
    };

    const existingResults = [];
    for (const root of validRoots) {
      const files = await listCloudAudioFilesRecursive(root.path);
      if (opts.excludeExisting) {
        for (const f of files) {
          try {
            const buf = await fs.promises.readFile(f);
            stateObj.hashes.add(crypto.createHash('sha256').update(buf).digest('hex'));
          } catch {}
        }
        if (!opts.dryRun) saveCloudWatchState(stateObj);
        continue;
      }
      for (const f of files) {
        try {
          const r = await processCandidate(f, root.path);
          if (r) existingResults.push({ provider: root.provider, ...r });
        } catch (err) {
          existingResults.push({ provider: root.provider, action: 'error', file: f, error: err.message });
        }
      }
    }

    if (opts.once) {
      console.log(opts.json
        ? JSON.stringify({ ok: true, dryRun: opts.dryRun, roots: validRoots, stateFile: stateObj.path, results: existingResults }, null, 2)
        : `\n✓ Cloud scan complete (${validRoots.length} root(s), ${existingResults.length} action(s), dryRun=${opts.dryRun})\n` +
          existingResults.map((r) => `  [${r.action}] ${path.basename(r.file)}${r.shareUrl ? ' -> ' + r.shareUrl : (r.error ? ' (' + r.error + ')' : '')}`).join('\n') + '\n');
      return;
    }

    console.log(`Watching ${validRoots.length} synced cloud folder(s): ${validRoots.map((r) => `${r.provider}:${r.path}`).join(', ')}`);
    for (const root of validRoots) {
      try {
        fs.watch(root.path, { recursive: true }, (_ev, fname) => {
          if (!fname) return;
          const full = path.join(root.path, String(fname));
          processCandidate(full, root.path)
            .then((r) => {
              if (r && r.shareUrl) console.log(`✓ [${root.provider}] ${path.basename(full)} -> ${r.shareUrl}`);
              else if (r && r.action === 'would_upload') console.log(`[dry-run] [${root.provider}] ${path.basename(full)} (${r.bytes} B)`);
            })
            .catch((e) => console.error(`✗ [${root.provider}] ${path.basename(full)}: ${e.message}`));
        });
      } catch {
        console.log(`Recursive fs.watch unavailable for ${root.path}; re-run with --once via cron/LaunchAgent.`);
      }
    }
    return;
  }

  if (opts.command === 'watch') {
    const watchDir = path.resolve(opts.target);
    if (!fs.existsSync(watchDir) || !fs.statSync(watchDir).isDirectory()) {
      console.error(`Bounces folder not found: ${watchDir}`);
      process.exit(1);
    }
    const processedHashes = new Set();
    const inFlightPaths = new Set();
    console.log(`Watching DAW Bounces folder: ${watchDir}`);
    console.log(`Mode: ${opts.price > 0 ? '$' + opts.price + ' USD paywall' : '$0 tracked promo'}${opts.passFee ? ' (fee pass-through ON)' : ''} · Studio: ${opts.studio}`);

    fs.watch(watchDir, async (_eventType, filename) => {
      if (!filename) return;
      const fullPath = path.join(watchDir, filename);
      if (!isSupportedBounceFile(fullPath) || inFlightPaths.has(fullPath)) return;
      inFlightPaths.add(fullPath);
      try {
        const settled = await waitForDawBounceToSettle(fullPath);
        if (!settled) return;
        const buf = await fs.promises.readFile(fullPath);
        const hash = crypto.createHash('sha256').update(buf).digest('hex');
        if (processedHashes.has(hash)) return;
        processedHashes.add(hash);

        console.log(`\n→ Detected finished bounce: ${filename} (${(buf.length / 1048576).toFixed(2)} MB)`);
        const res = await mintPaywalledBounce(fullPath, opts);
        console.log(`✓ Ready & copied to clipboard: ${res.shareUrl}`);
      } catch (err) {
        console.error(`✗ Failed to mint link for ${filename}: ${err.message}`);
      } finally {
        inFlightPaths.delete(fullPath);
      }
    });
  }
}

let isDirectExecution = false;
const selfFilePath = fileURLToPath(import.meta.url);
try {
  isDirectExecution =
    Boolean(process.argv[1]) &&
    fs.realpathSync(process.argv[1]) === fs.realpathSync(selfFilePath);
} catch {
  isDirectExecution =
    Boolean(process.argv[1]) &&
    path.resolve(process.argv[1]) === path.resolve(selfFilePath);
}
if (isDirectExecution) {
  runCli().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
}
