/**
 * Orphestra Zero-Dependency JavaScript / TypeScript ESM SDK (`orphestra-mcp` v1.8.2)
 * Works in Node.js 18+, Bun, Deno, Cloudflare Workers, Vercel Edge, and Browsers.
 */

export class OrphestraClient {
  constructor(options = {}) {
    this.baseUrl = String(options.baseUrl || 'https://orphestra.io').replace(/\/+$/, '');
    this.apiKey = options.apiKey || null;
    this.mcpSessionId = options.mcpSessionId || null;
    this.fetchImpl = options.fetch || globalThis.fetch.bind(globalThis);
  }

  _headers(extra = {}) {
    const h = Object.assign({ 'User-Agent': 'orphestra-mcp-sdk/1.8.2' }, extra);
    if (this.apiKey) h['X-API-Key'] = this.apiKey;
    if (this.mcpSessionId) h['Mcp-Session-Id'] = this.mcpSessionId;
    return h;
  }

  async _json(method, path, body) {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: this._headers(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const sid = res.headers && typeof res.headers.get === 'function' ? res.headers.get('mcp-session-id') : null;
    if (sid) this.mcpSessionId = sid;
    const data = await res.json();
    if (!res.ok) {
      const err = new Error((data && data.error) || `Orphestra HTTP ${res.status}`);
      err.status = res.status;
      err.payload = data;
      throw err;
    }
    return data;
  }

  /** Issue a free 100-track/mo developer sandbox key and bind it to this client instance. */
  async issueSandboxKey({ email, workspaceName = 'App Integration' }) {
    const res = await this._json('POST', '/api/orphestra/v1/keys/sandbox', { email, workspaceName });
    if (res && res.apiKey) this.apiKey = res.apiKey;
    return res;
  }

  /** List all 6 music legal & technical PDF templates + schemas. */
  async listTemplates(docType) {
    const suffix = docType ? `/${encodeURIComponent(docType)}` : '';
    return this._json('GET', `/api/orphestra/v1/templates${suffix}`);
  }

  /** Validate 100.00% (10,000 bps) PRO/MLC songwriter splits & SoundExchange Featured Artist LOD math. */
  async validateSplits(params) {
    return this._json('POST', '/api/orphestra/v1/splits/validate', params);
  }

  /** Inspect RIFF/WAVE/BWF audio bytes (Uint8Array / ArrayBuffer / Buffer) for DSP & Apple Digital Masters QC. */
  async inspectWav(wavBytes, filename = 'master.wav') {
    const res = await this.fetchImpl(
      `${this.baseUrl}/api/orphestra/v1/audio/inspect?filename=${encodeURIComponent(filename)}`,
      {
        method: 'POST',
        headers: this._headers({ 'Content-Type': 'audio/wav' }),
        body: wavBytes,
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error((data && data.error) || `Orphestra inspectWav HTTP ${res.status}`);
    return data;
  }

  /** Render a vector ISO PDF 1.4 contract (`Uint8Array` PDF bytes + `termsSha256`). */
  async renderPdf(docType, payload, options = {}) {
    const res = await this.fetchImpl(`${this.baseUrl}/api/orphestra/v1/envelopes/render-pdf`, {
      method: 'POST',
      headers: this._headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        docType,
        payload,
        draftMode: Boolean(options.draftMode),
        format: options.asJson ? 'json' : 'pdf',
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Orphestra renderPdf HTTP ${res.status}: ${errText}`);
    }
    if (options.asJson) return res.json();
    const bytes = new Uint8Array(await res.arrayBuffer());
    return {
      bytes,
      termsSha256: res.headers.get('x-orphestra-terms-sha256') || null,
    };
  }

  /** Generate a multi-document release packet (`studio_mix`, `beat_lease`, `co_write`, `full_release`). */
  async generateReleaseBundle(params) {
    return this._json('POST', '/api/orphestra/v1/envelopes/bundle', params);
  }

  /** Create a live multi-party E-SIGN envelope with unique counterparty signing links & Ed25519 completion sealing. */
  async createEnvelope(params) {
    return this._json('POST', '/api/orphestra/v1/envelopes', params);
  }

  /** Fetch live envelope signing progress & Ed25519 completion seal. */
  async getEnvelope(envelopeId, manageToken) {
    const headers = manageToken ? { 'X-Orphestra-Manage-Token': manageToken } : {};
    const res = await this.fetchImpl(
      `${this.baseUrl}/api/orphestra/v1/envelopes/${encodeURIComponent(envelopeId)}`,
      { method: 'GET', headers: this._headers(headers) }
    );
    const data = await res.json();
    if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
    return data;
  }

  /** Verify an RFC 8032 Ed25519 completion seal against Orphestra's public key. */
  async verifySeal({ canonicalPayload, signature }) {
    return this._json('POST', '/api/orphestra/v1/envelopes/verify-seal', { canonicalPayload, signature });
  }

  /** Invoke any hosted Orphestra MCP tool directly over Streamable-HTTP JSON-RPC 2.0. */
  async callMcpTool(name, args = {}) {
    const rpc = await this._json('POST', '/api/orphestra/mcp', {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name, arguments: args },
    });
    if (rpc && rpc.error) {
      throw new Error(rpc.error.message || 'MCP RPC error');
    }
    return (rpc && rpc.result && rpc.result.structuredContent) || (rpc && rpc.result);
  }

  /** Discover commercial workflows tailored to profession & objective. */
  async exploreWorkflows(params = {}) {
    return this.callMcpTool('orphestra_explore_workflows', params);
  }

  /** Run an interactive studio sample demo (`mixing_escrow_850`, `stem_intake_qc`, `producer_split_and_beat_lease`, `sync_pitch_focus_radar`, `distributor_upload_leak_hold`). */
  async runInteractiveDemo(params = {}) {
    return this.callMcpTool('orphestra_run_interactive_demo', params);
  }

  /** Calculate deterministic Free (4.0% min $1) vs $29/mo Creator Pro (1.0% cap $75, break-even $966.67/mo) math. */
  async estimateSavings(params = {}) {
    return this.callMcpTool('orphestra_estimate_savings', params);
  }

  /** Stage a production workflow without side effects (`preparation_token` + `requires_user_confirmation: true`). */
  async prepareWorkflow(params) {
    return this.callMcpTool('orphestra_prepare_workflow', params);
  }

  /** Execute a staged workflow after explicit user confirmation (`confirmedByUser: true`). */
  async executeWorkflow(params) {
    return this.callMcpTool('orphestra_execute_workflow', params);
  }

  /** Fetch live Studio Workspace usage and data-driven plan ROI. */
  async getUsageAndPricing(params = {}) {
    return this.callMcpTool('orphestra_get_usage_and_pricing', params);
  }

  /** Generate an authorized Stripe Checkout URL (`creator_pro`, `roster_team`, `studio_api`) with MCP attribution. */
  async prepareCheckout(params) {
    return this.callMcpTool('orphestra_prepare_checkout', params);
  }

  /** Inspect live payment, signature, stem QC, and workspace attribution status. */
  async getWorkflowStatus(params = {}) {
    return this.callMcpTool('orphestra_get_workflow_status', params);
  }

  /** Create a configurable Music CPQ Quote-to-Cash proposal (`deal_...`). */
  async createDealQuote(params) {
    return this._json('POST', '/api/orphestra/v1/deals', params);
  }

  /** Fetch a Music CPQ Quote-to-Cash proposal (`deal_...`). */
  async getDealQuote(dealId, manageToken) {
    const headers = manageToken ? { 'X-Orphestra-Manage-Token': manageToken } : {};
    const res = await this.fetchImpl(`${this.baseUrl}/api/orphestra/v1/deals/${encodeURIComponent(dealId)}`, {
      method: 'GET',
      headers: this._headers(headers),
    });
    const data = await res.json();
    if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
    return data;
  }

  /** Update selected optional deliverables/upgrades on an open CPQ quote. */
  async configureDealQuote(dealId, selectedItemIds = []) {
    return this._json('POST', `/api/orphestra/v1/deals/${encodeURIComponent(dealId)}/configure`, { selectedItemIds });
  }

  /** Co-sign and lock a CPQ quote (`2/2` Ed25519 seal + auto-provisioned Stage-0 stem intake). */
  async acceptDealQuote(dealId, { legalName, email, consentAccepted = true, selectedItemIds } = {}) {
    return this._json('POST', `/api/orphestra/v1/deals/${encodeURIComponent(dealId)}/accept`, {
      legalName,
      email,
      consentAccepted,
      selectedItemIds,
    });
  }

  /** Provision an Embedded B2B Platform Partner sandbox credential & widget snippet (`ptnr_...`). */
  async requestPartnerPilot(params) {
    return this._json('POST', '/api/orphestra/v1/partners/pilot', params);
  }

  /** Batch-validate an entire EP/album release manifest (ADM 24-bit headroom, ISRCs & 100.00% splits) before DSP delivery. */
  async batchValidateReleaseQc(params) {
    return this.callMcpTool('orphestra_batch_validate_release_qc', params);
  }

  /** Check a suspect audio file or SHA-256 against Orphestra RIFF LIST-INFO tags & custody records. */
  async checkAudioProvenance(params) {
    return this.callMcpTool('orphestra_check_audio_provenance_or_leak', params);
  }
}

export default OrphestraClient;
