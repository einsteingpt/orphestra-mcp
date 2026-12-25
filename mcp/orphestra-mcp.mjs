#!/usr/bin/env node
/**
 * Orphestra MCP Server — Zero-Dependency Stdio Bridge & Local File Helper (`npx -y orphestra-mcp`)
 *
 * Bridges any stdio MCP host (Claude Desktop, Cursor, Claude Code, Antigravity, Windsurf, Codex)
 * to `https://orphestra.io/api/orphestra/mcp` while preserving `Mcp-Session-Id` journey attribution
 * and adding local filesystem ergonomics:
 *   - `orphestra_execute_workflow`: accepts `localAudioPath` on disk to mint live paywalled rooms directly
 *   - `orphestra_inspect_wav_specs`: accepts local `wavFilePath` directly from disk
 *   - `orphestra_render_music_pdf`: accepts `outputPdfPath` to save vector PDFs straight to disk
 *   - `orphestra_generate_release_packet`: accepts `outputDir` to write all bundle PDFs to disk
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const PKG_VERSION = '1.6.0';
const REMOTE_MCP_URL = process.env.ORPHESTRA_MCP_URL || 'https://orphestra.io/api/orphestra/mcp';
const API_KEY = process.env.ORPHESTRA_API_KEY || '';
const WORKSPACE_KEY = process.env.ORPHESTRA_WORKSPACE_KEY || '';
const MAX_INLINE_AUDIO_BYTES = 12 * 1024 * 1024;

let activeSessionId = '';

const argv = process.argv.slice(2);

if (argv.includes('--version') || argv.includes('-v')) {
  process.stdout.write(`orphestra-mcp v${PKG_VERSION}\n`);
  process.exit(0);
}

if (argv.includes('--help') || argv.includes('-h')) {
  process.stdout.write(
    [
      `orphestra-mcp v${PKG_VERSION} — Music Commerce, Audio Watermarking, WAV QC, Split Math & Ed25519 E-Sign MCP Server`,
      '',
      'Usage:',
      '  npx -y orphestra-mcp              Start stdio JSON-RPC 2.0 MCP server',
      '  npx -y orphestra-mcp --doctor     Verify connectivity to https://orphestra.io/api/orphestra/mcp',
      '  npx -y orphestra-mcp --version    Print package version',
      '',
      'Zero-install Remote HTTP alternative (Claude Code / Cursor / Antigravity):',
      '  claude mcp add --transport http orphestra https://orphestra.io/api/orphestra/mcp',
      '',
      'Optional Environment Variables:',
      '  ORPHESTRA_API_KEY   Optional Creator Pro / Sandbox / API key for lower escrow rates & watermarking endpoints',
      '  ORPHESTRA_MCP_URL   Override remote MCP endpoint (default: https://orphestra.io/api/orphestra/mcp)',
      '',
    ].join('\n')
  );
  process.exit(0);
}

function buildHeaders() {
  const h = {
    'Content-Type': 'application/json',
    'User-Agent': `orphestra-mcp-npm/${PKG_VERSION}`,
  };
  if (API_KEY) {
    h['X-API-Key'] = API_KEY;
    h['Authorization'] = `Bearer ${API_KEY}`;
  } else if (WORKSPACE_KEY) {
    h['Authorization'] = `Bearer ${WORKSPACE_KEY}`;
  }
  if (WORKSPACE_KEY) {
    h['X-Orphestra-Workspace-Key'] = WORKSPACE_KEY;
  }
  if (activeSessionId) {
    h['Mcp-Session-Id'] = activeSessionId;
  }
  return h;
}

if (argv.includes('--doctor')) {
  try {
    const initResp = await fetch(REMOTE_MCP_URL, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          clientInfo: { name: 'orphestra-mcp-doctor', version: PKG_VERSION },
        },
      }),
    });
    const sid = initResp.headers.get('mcp-session-id');
    if (sid) activeSessionId = sid;
    const initJson = await initResp.json();
    const toolsResp = await fetch(REMOTE_MCP_URL, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    });
    const toolsJson = await toolsResp.json();
    const tools = (toolsJson && toolsJson.result && toolsJson.result.tools) || [];
    process.stdout.write(
      JSON.stringify(
        {
          ok: initResp.ok && toolsResp.ok && tools.length > 0,
          endpoint: REMOTE_MCP_URL,
          serverInfo: initJson && initJson.result && initJson.result.serverInfo,
          toolCount: tools.length,
          tools: tools.map((t) => t.name),
        },
        null,
        2
      ) + '\n'
    );
    process.exit(initResp.ok && tools.length > 0 ? 0 : 1);
  } catch (err) {
    process.stderr.write(`orphestra-mcp doctor error: ${err.message}\n`);
    process.exit(1);
  }
}

function enrichToolsForLocalStdio(rpcOut) {
  const tools = rpcOut && rpcOut.result && rpcOut.result.tools;
  if (!Array.isArray(tools)) return rpcOut;
  for (const t of tools) {
    if (!t || !t.inputSchema || !t.inputSchema.properties) continue;
    if (t.name === 'orphestra_execute_workflow') {
      t.inputSchema.properties.localAudioPath = {
        type: 'string',
        description:
          'Optional local filesystem path to a .wav/.aiff/.flac master on disk (up to 12 MB inline via stdio; larger 24-bit files automatically return a pre-filled 1-click S3 presigned drop room).',
      };
    } else if (t.name === 'orphestra_inspect_wav_specs') {
      t.inputSchema.required = [];
      t.inputSchema.properties.wavFilePath = {
        type: 'string',
        description: 'Local filesystem path to a .wav/.bwf file (alternative to wavBase64 in stdio mode).',
      };
    } else if (t.name === 'orphestra_render_music_pdf') {
      t.inputSchema.properties.outputPdfPath = {
        type: 'string',
        description: 'Optional local filesystem path where the rendered vector .pdf should be saved.',
      };
    } else if (t.name === 'orphestra_generate_release_packet') {
      t.inputSchema.properties.outputDir = {
        type: 'string',
        description: 'Optional local directory path where all generated release packet .pdf files should be written.',
      };
    }
  }
  return rpcOut;
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    return;
  }

  try {
    let outputPdfPath = null;
    let outputDir = null;

    if (msg.method === 'tools/call' && msg.params && msg.params.arguments) {
      const args = msg.params.arguments;
      if (msg.params.name === 'orphestra_execute_workflow' && args.localAudioPath && !args.audioBase64) {
        const resolved = path.resolve(String(args.localAudioPath));
        const st = fs.statSync(resolved);
        if (st.size <= MAX_INLINE_AUDIO_BYTES) {
          const buf = fs.readFileSync(resolved);
          args.audioBase64 = buf.toString('base64');
          args.audioFilename = args.audioFilename || path.basename(resolved);
        }
      }
      if (msg.params.name === 'orphestra_inspect_wav_specs' && args.wavFilePath && !args.wavBase64) {
        const resolved = path.resolve(String(args.wavFilePath));
        const buf = fs.readFileSync(resolved);
        args.wavBase64 = buf.toString('base64');
        args.filename = args.filename || path.basename(resolved);
      }
      if (msg.params.name === 'orphestra_render_music_pdf' && args.outputPdfPath) {
        outputPdfPath = path.resolve(String(args.outputPdfPath));
      }
      if (msg.params.name === 'orphestra_generate_release_packet' && args.outputDir) {
        outputDir = path.resolve(String(args.outputDir));
        args.includePdfBase64 = true;
      }
    }

    const resp = await fetch(REMOTE_MCP_URL, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(msg),
    });

    const sid = resp.headers.get('mcp-session-id');
    if (sid) activeSessionId = sid;

    if (resp.status === 202 || msg.id === undefined) return;
    let rpcOut = await resp.json();

    if (msg.method === 'tools/list') {
      rpcOut = enrichToolsForLocalStdio(rpcOut);
    }

    const sc = rpcOut && rpcOut.result && rpcOut.result.structuredContent;
    if (outputPdfPath && sc && sc.pdfBase64) {
      fs.mkdirSync(path.dirname(outputPdfPath), { recursive: true });
      fs.writeFileSync(outputPdfPath, Buffer.from(sc.pdfBase64, 'base64'));
      sc.savedToDisk = outputPdfPath;
      delete sc.pdfBase64;
      rpcOut.result.content = [{ type: 'text', text: JSON.stringify(sc, null, 2) }];
    } else if (outputDir && sc && Array.isArray(sc.documents)) {
      fs.mkdirSync(outputDir, { recursive: true });
      const writtenFiles = [];
      for (const doc of sc.documents) {
        if (doc && doc.pdfBase64 && doc.filename) {
          const dest = path.join(outputDir, path.basename(doc.filename));
          fs.writeFileSync(dest, Buffer.from(doc.pdfBase64, 'base64'));
          doc.savedToDisk = dest;
          delete doc.pdfBase64;
          writtenFiles.push(dest);
        }
      }
      sc.savedFiles = writtenFiles;
      rpcOut.result.content = [{ type: 'text', text: JSON.stringify(sc, null, 2) }];
    }

    process.stdout.write(JSON.stringify(rpcOut) + '\n');
  } catch (err) {
    if (msg && msg.id !== undefined) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32603, message: err.message },
        }) + '\n'
      );
    }
  }
});
