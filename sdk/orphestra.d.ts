export type OrphestraDocType =
  | 'invoice_release'
  | 'beat_license'
  | 'deal_memo'
  | 'master_spec'
  | 'split_lod'
  | 'custody_dmca';

export type OrphestraWorkflowName =
  | 'cpq_music_quote'
  | 'protected_delivery'
  | 'stem_intake_deposit'
  | 'beat_license_delivery'
  | 'split_sheet_esign'
  | 'pitch_roster_campaign'
  | 'sandbox_api_onboarding'
  | 'distributor_pilot';

export interface OrphestraWriterInput {
  name: string;
  splitPct: number;
  role?: string;
  pro?: string;
  ipi?: string;
  publisher?: string;
  email?: string;
  controlled?: boolean;
}

export interface OrphestraClientOptions {
  baseUrl?: string;
  apiKey?: string;
  mcpSessionId?: string;
  fetch?: typeof fetch;
}

export declare class OrphestraClient {
  baseUrl: string;
  apiKey: string | null;
  mcpSessionId: string | null;
  constructor(options?: OrphestraClientOptions);
  issueSandboxKey(params: { email: string; workspaceName?: string }): Promise<{ success: boolean; apiKey: string }>;
  listTemplates(docType?: OrphestraDocType): Promise<Record<string, unknown>>;
  validateSplits(params: {
    trackTitle?: string;
    artistName?: string;
    isrc?: string;
    masterPointsPct?: number;
    containsUnclearedSamples?: boolean;
    writers: OrphestraWriterInput[];
  }): Promise<Record<string, unknown>>;
  inspectWav(wavBytes: Uint8Array | ArrayBuffer, filename?: string): Promise<Record<string, unknown>>;
  renderPdf(
    docType: OrphestraDocType,
    payload: Record<string, unknown>,
    options?: { draftMode?: boolean; asJson?: boolean }
  ): Promise<{ bytes: Uint8Array; termsSha256: string | null }>;
  generateReleaseBundle(params: Record<string, unknown>): Promise<Record<string, unknown>>;
  createEnvelope(params: Record<string, unknown>): Promise<Record<string, unknown>>;
  getEnvelope(envelopeId: string, manageToken?: string): Promise<{ envelope: Record<string, unknown> }>;
  verifySeal(params: { canonicalPayload: string; signature: string }): Promise<{ valid: boolean; keyId: string }>;
  callMcpTool<T = Record<string, unknown>>(name: string, args?: Record<string, unknown>): Promise<T>;
  exploreWorkflows(params?: {
    profession?: string;
    objective?: string;
    invoiceAmountUsd?: number;
    monthlyVolumeUsd?: number;
    journeyId?: string;
    workspaceKey?: string;
  }): Promise<Record<string, unknown>>;
  runInteractiveDemo(params?: {
    demo?:
      | 'mixing_escrow_850'
      | 'stem_intake_qc'
      | 'producer_split_and_beat_lease'
      | 'sync_pitch_focus_radar'
      | 'distributor_upload_leak_hold';
    invoiceAmountUsd?: number;
    journeyId?: string;
  }): Promise<Record<string, unknown>>;
  estimateSavings(params?: {
    invoiceAmountUsd?: number;
    monthlyInvoiceVolumeUsd?: number;
    deliveriesPerMonth?: number;
    recipientsPerPitch?: number;
    apiCallsPerMonth?: number;
    passFeeToClient?: boolean;
    journeyId?: string;
  }): Promise<Record<string, unknown>>;
  prepareWorkflow(params: {
    workflow: OrphestraWorkflowName;
    trackTitle?: string;
    studioOrArtistName?: string;
    clientOrRecipientName?: string;
    recipients?: string[];
    invoiceAmountUsd?: number;
    depositPct?: number;
    passFeeToClient?: boolean;
    requireAtomicEsign?: boolean;
    senderEmail?: string;
    clientEmail?: string;
    writers?: OrphestraWriterInput[];
    journeyId?: string;
    workspaceKey?: string;
  }): Promise<Record<string, unknown>>;
  executeWorkflow(params: {
    preparationToken: string;
    confirmedByUser: boolean;
    audioBase64?: string;
    audioFilename?: string;
    notifyByEmail?: boolean;
    journeyId?: string;
    workspaceKey?: string;
  }): Promise<Record<string, unknown>>;
  getUsageAndPricing(params?: {
    journeyId?: string;
    workspaceKey?: string;
    projectedMonthlyVolumeUsd?: number;
  }): Promise<Record<string, unknown>>;
  prepareCheckout(params: {
    plan: 'creator_pro' | 'studio_pro' | 'roster_team' | 'studio_api';
    confirmedByUser: boolean;
    email?: string;
    studioName?: string;
    journeyId?: string;
    workspaceKey?: string;
  }): Promise<Record<string, unknown>>;
  getWorkflowStatus(params?: {
    journeyId?: string;
    workspaceKey?: string;
    envelopeId?: string;
    intakeId?: string;
    dealId?: string;
    roomId?: string;
  }): Promise<Record<string, unknown>>;
  createDealQuote(params: {
    dealType?: 'mix_master_cpq' | 'beat_license_cpq' | 'custom_production_cpq';
    projectTitle: string;
    studioName?: string;
    clientName?: string;
    baseFeeUsd?: number;
    depositPct?: number;
    includedRevisions?: number;
    masterPointsPct?: number;
    senderEmail?: string;
    clientEmail?: string;
    workspaceKey?: string;
  }): Promise<Record<string, unknown>>;
  getDealQuote(dealId: string, manageToken?: string): Promise<Record<string, unknown>>;
  configureDealQuote(dealId: string, selectedItemIds: string[]): Promise<Record<string, unknown>>;
  acceptDealQuote(
    dealId: string,
    params: { legalName: string; email?: string; consentAccepted: boolean; selectedItemIds?: string[] }
  ): Promise<Record<string, unknown>>;
  requestPartnerPilot(params: {
    platformName: string;
    email: string;
    vertical?: 'daw_plugin' | 'beat_marketplace' | 'indie_distributor' | 'management_saas' | 'studio_crm' | 'publishing_admin';
    monthlyActiveCreators?: number;
  }): Promise<Record<string, unknown>>;
  batchValidateReleaseQc(params: {
    releaseTitle?: string;
    artistName?: string;
    upc?: string;
    tracks: Array<Record<string, unknown>>;
  }): Promise<Record<string, unknown>>;
  checkAudioProvenance(params: {
    wavBase64?: string;
    sha256?: string;
    watermarkToken?: string;
    trackTitle?: string;
  }): Promise<Record<string, unknown>>;
}

export default OrphestraClient;
