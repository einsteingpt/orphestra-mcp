# Security Policy

Orphestra takes security, unreleased audio confidentiality, and cryptographic integrity seriously.

## Supported Versions

| Version | Supported |
| --- | --- |
| `1.8.x` (live Streamable HTTP & npm) | Yes |
| `< 1.8.0` | Upgrade to `1.8.2` |

## Reporting a Vulnerability

Please email **security@orphestra.io** with reproduction steps, affected endpoint or tool name, and relevant technical detail **before** disclosing publicly.

- **Safe harbor:** Good-faith research against accounts, rooms, or files you own or control is welcomed. We will not pursue legal action against researchers operating within these bounds who allow reasonable remediation time.
- **Out of scope:** DoS/DDoS, volumetric load testing, phishing, spam, social engineering, or accessing other customers' rooms or audio.
- **Architecture & trust docs:** [orphestra.io/security](https://orphestra.io/security)
- **Offline key verification:** Ed25519 JWKS public keys are published at:
  - `https://orphestra.io/api/orphestra/v1/attestation/public-key`
  - `https://orphestra.io/api/orphestra/v1/envelopes/public-key`
- **Data handling:** Zero AI training on customer audio. Local QC tools run without uploading audio; hosted `/deliver` rooms store AES-256 encrypted masters in Cloudflare R2 (ENAM) for the plan TTL (`7–180` days) or until manual purge.
