# <img src="https://orphestra.io/assets/orphestra-stripe-icon.png" alt="Orphestra vinyl record logo" width="38" align="absmiddle"> Orphestra — Lock Unpaid Mixes, Split Sheets, Beat Licenses & Leak Tracing (MCP)

[![Orphestra MCP connector](https://glama.ai/mcp/connectors/io.orphestra/music-engine/badges/score.svg)](https://glama.ai/mcp/connectors/io.orphestra/music-engine) [![einsteingpt/orphestra-mcp MCP server](https://glama.ai/mcp/servers/einsteingpt/orphestra-mcp/badges/score.svg)](https://glama.ai/mcp/servers/einsteingpt/orphestra-mcp)

Connect Claude, ChatGPT, Cursor, or Antigravity to handle the business side of releasing music — **without vocal tags, chasing unpaid balances, or broken split sheets**. Free to start (no signup required for demos, WAV checks, split math, or PDF drafts).

---

## Try Asking Claude or ChatGPT Right After Connecting

1. **Get paid before sending final WAVs:**
   > *"My client owes me $350 for this mix — let them listen to a clean preview, lock the 24-bit WAV until they pay, and tell me if Creator Pro ($29/mo + 1.0% cap $75) saves me money vs. the 4.0% Free fee."*
2. **Fix split rounding & create signable paperwork:**
   > *"Three of us wrote a song (33.33% each). Fix the rounding to 100.00%, include 4 producer points for SoundExchange, and draft a signable split sheet."*
3. **Pitch unreleased music safely:**
   > *"Set up private, untagged pitch links for 5 A&R contacts so I can see who replayed which hook — and trace the exact copy if it leaks."*
4. **Check a release before uploading:**
   > *"Check if my 24-bit WAV, ISRC, and splits are ready for Spotify, Apple Music, and DistroKid."*

---

## 1. Connect in 10 Seconds (Zero Install)

- **Claude.ai (Remote Connector):** Settings → Connectors → Add `https://orphestra.io/api/orphestra/mcp`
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
- **Glama Inspector:** Verified on [Glama (`io.orphestra/music-engine`)](https://glama.ai/mcp/connectors/io.orphestra/music-engine) & `mcptry` (`88/100`).
- **Live browser try-it (zero install):** https://orphestra.io/integrations

---

## Studio Project Workflows (Album Mastering · Two Reference Tracks)

Run a full mixing or mastering job from first quote to final master alongside WeTransfer, Dropbox, or Drive:

- **`POST /api/orphestra/v1/payout-quote`** — single versioned (`2026-12-27.v1`) integer-cent payout calculator across calculator, quotes, delivery, invoices, API, and MCP.
- **`GET /api/orphestra/v1/projects/templates`** — reusable templates (`album_mastering_two_ref`, `simple_delivery`, `deposit_first_intake`).
- **`GET /api/orphestra/v1/projects/demo-fixture`** — isolated simulated 4-track EP demo (`$700` base; zero sends/charges).
- **`POST /api/orphestra/v1/projects`** & **`/api/orphestra/v1/projects/:id/*`** — role-scoped project lifecycle (quote confirm/accept, intake & external receipt vs upload inspection, 2-reference pair & 50% invoice, no-cost exit before payment, balance gate, 5 collection revision passes, version/sequence-bound approval, independent QC, format exports, release receipt, and settings clone).
- **MCP Tool `orphestra_get_project_status`** — read-only answer to *"What's holding up this album?"* (stage, next action, responsible role, due vs collected, lock reasons).
- **MCP `orphestra_prepare_workflow` / `orphestra_execute_workflow`** — supports `album_mastering_project` and `project_action` with server-enforced confirmation (`confirmedByUser: true` + scoped `roleToken`).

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

## 3. What's Inside (20 Tools)
- Payment-gated 24-bit WAV mix/master deliveries & configurable studio quotes
- Pre-session stem intake QC & upfront deposits
- Silent `-90.3 dBFS` per-recipient audio watermarks, listener `%` focus radar & leak attribution (up to 50 contacts)
- Pre-DSP release QC (BS.1770-4 LUFS, 4× true-peak `dBTP`, ADM BWF headroom, fake-MP3 upscale checks, ISRC validation)
- `100.00%` (`10,000 bps`) songwriter splits & SoundExchange producer-point LOD math
- 6 vector PDF 1.4 contracts & multi-party `Ed25519` e-signature envelopes

## Links
- Integrations & Live Try-It: https://orphestra.io/integrations
- Developer Playground: https://orphestra.io/developers
- Security & Trust: https://orphestra.io/security
- Privacy: https://orphestra.io/privacy · Terms: https://orphestra.io/terms
- Support: jesse@orphestra.io
