# Changelog

All notable changes to `orphestra-mcp` and the hosted `https://orphestra.io/api/orphestra/mcp` Streamable HTTP server are documented here.

## [1.8.2] — 2026-12-31 (Prober Compliance & Trust Polish)

### Fixed
- **Protocol negotiation:** Unknown/newer client `protocolVersion` headers (e.g. `2025-11-25`) now negotiate cleanly to `2025-06-18` instead of downgrading to `2025-03-26`; `GET /api/orphestra/mcp` now reports `protocolVersion: "2025-06-18"`, `supportedProtocolVersions`, `toolCount`, and discovery URLs.
- **JSON-RPC spec parity:** Added `resources/templates/list` returning `{ resourceTemplates: [] }` and updated unknown MCP tool errors from `-32601` to `-32602` per MCP `2025-06-18`.
- **Schema strictness:** Added `additionalProperties: false` to strict read-only tool `inputSchema`s (`orphestra_list_templates`, `orphestra_validate_royalty_splits`, `orphestra_get_envelope_status`, `orphestra_verify_ed25519_seal`, `orphestra_estimate_savings`) so mistyped argument names fail explicitly instead of silently defaulting.
- **Manifest honesty & parity:** Fixed `glama.json` `maintainers` to match actual GitHub owner (`einsteingpt`), fixed `server.json` icon `sizes` to `["256x256"]`, removed unverified hardcoded Glama score strings from discovery manifests, aligned `"payment-gated delivery"` wording with Terms of Service, and restored `min $0.50` on Creator Pro.

### Added
- Published SEP-1649 Server Card at `https://orphestra.io/.well-known/mcp/server-card.json` and `https://orphestra.io/glama.json`.
- Added `SECURITY.md`, `CHANGELOG.md`, `tests/manifest.test.mjs`, and GitHub Actions CI workflow (Node 20 & 22).

## [1.8.2] — 2026-12-25
- Expanded hosted MCP server to `20` tools (`18` under `?policy=openai`), added `orphestra_inspect_media`, two-reference album mastering projects, and server-authoritative payout quotes (`OpenAPI v1.11.0`).

## [1.8.1] — 2026-12-21
- Initial public npm publication of `orphestra-mcp` stdio bridge with `--version` and `--doctor`.
