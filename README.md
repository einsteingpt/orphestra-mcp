# <img src="./assets/orphestra-icon.png" alt="Orphestra vinyl record logo" width="38" align="absmiddle"> Orphestra — Music Commerce, DAW Automation, Audio QC & Provenance MCP

[![Orphestra MCP connector](https://glama.ai/mcp/connectors/io.orphestra/music-engine/badges/score.svg)](https://glama.ai/mcp/connectors/io.orphestra/music-engine)

Remote Streamable-HTTP **Model Context Protocol (MCP)** server (`18` tools + SEP-1865 interactive UI), **1-command DAW integrations** (REAPER ReaScript/ReaPack, Pro Tools SoundFlow, macOS Finder Quick Action, binary SMF MIDI / REAPER CSV / Pro Tools TXT timeline marker exports), zero-dependency CLI & SDK, and OpenAPI 3.1 specs for [`orphestra.io`](https://orphestra.io).

Browse Orphestra's tools, inspect its quality score, or test it live in [Glama MCP Inspector](https://glama.ai/mcp/connectors/io.orphestra/music-engine) (also published on the Official MCP Registry as `io.orphestra/music-engine`).

## 1. Connect AI Assistants via Remote MCP (Zero Install)

- **Claude Code:**
  ```bash
  claude mcp add --transport http orphestra https://orphestra.io/api/orphestra/mcp
  ```
- **Cursor / Antigravity / Windsurf / Claude Desktop (`.mcp.json`):**
  ```json
  {
    "mcpServers": {
      "orphestra": {
        "url": "https://orphestra.io/api/orphestra/mcp"
      }
    }
  }
  ```
- **ChatGPT / OpenAI Remote MCP:** `https://orphestra.io/api/orphestra/mcp?policy=openai`
- **Local Stdio Bridge (local `.wav` & `.pdf` access):** `npx -y orphestra-mcp`

## 2. One-Line Sound-Engineer & DAW Installer

```bash
# Preview paths without writing
curl -fsSL https://orphestra.io/cli/install.sh | bash -s -- --daw all --dry-run

# Install CLI + REAPER ReaScript + Pro Tools SoundFlow + macOS Finder Quick Action
curl -fsSL https://orphestra.io/cli/install.sh | bash -s -- --daw all --studio "My Studio" --price 350
```

| Workflow | Entrypoint |
| --- | --- |
| **DAW Bounce Watcher & CLI** | [`cli/orphestra-drop.mjs`](./cli/orphestra-drop.mjs) |
| **REAPER Lua ReaScript & ReaPack** | [`integrations/reaper/index.xml`](./integrations/reaper/index.xml) |
| **Pro Tools SoundFlow Package** | [`integrations/soundflow/package.json`](./integrations/soundflow/package.json) |
| **DAW Timeline Markers (`.csv`, `.mid`, `.txt`)** | `POST https://orphestra.io/api/orphestra/v1/rooms/markers/export` |
| **QuickBooks / HoneyBook / Dubsado Unlock** | `POST https://orphestra.io/api/orphestra/v1/integrations/accounting/invoice-paid` |
| **n8n Workflow / Airtable / Google Sheets** | [`integrations/`](./integrations/) |
| **Agent Skill (`SKILL.md`)** | [`SKILL.md`](./SKILL.md) |
| **OpenAPI 3.1 Spec** | [`openapi.json`](./openapi.json) |
| **Zero-Dep ESM SDK + Types** | [`sdk/orphestra.mjs`](./sdk/orphestra.mjs) / [`sdk/orphestra.d.ts`](./sdk/orphestra.d.ts) |

## 3. Capabilities (18 MCP Tools)
- Configurable Music CPQ quotes & payment-gated 24-bit WAV escrow deliveries
- Stage-0 stem intake QC & deposits
- Silent `-90.3 dBFS` per-recipient audio watermarking & leak attribution (50-recipient pitch rosters)
- Batch pre-DSP release QC (Apple Digital Masters `24-bit / -1.0 dBFS`, fake-MP3 upscale checks, ISRC validation)
- `100.00%` (`10,000 bps`) songwriter publishing split & SoundExchange Featured Artist LOD math
- 6 Vector PDF 1.4 music contracts & multi-party RFC 8032 `Ed25519` e-signature envelopes

## Links
- Web Hub: https://orphestra.io/integrations
- Developer Playground: https://orphestra.io/developers
- Privacy Policy: https://orphestra.io/privacy
- Terms: https://orphestra.io/terms
- Support: jesse@orphestra.io
