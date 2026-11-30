# VeilDesk — Zero-Leak Privacy Firewall & Split-Brain Document Negotiator

[![License](https://img.shields.io/badge/License-Apache_2.0-emerald.svg)](LICENSE)
[![Firebase AI Logic](https://img.shields.io/badge/Firebase_AI_Logic-v13.4.0_Hybrid_SDK-sky.svg)](https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference)
[![#BuildHybridAI 2026](https://img.shields.io/badge/%23BuildHybridAI-2026_Hackathon-amber.svg)](https://firebasehybridaihackathon.devpost.com/)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages_HTTPS-10b981.svg)](https://lenhihaoseo.github.io/veildesk/)

> **Live Working Demo (Zero Setup Required):** [https://lenhihaoseo.github.io/veildesk/](https://lenhihaoseo.github.io/veildesk/)

**VeilDesk** is an offline-capable Chrome Web App / PWA that solves a real enterprise and freelance dilemma: **how to use frontier cloud Gemini reasoning on highly sensitive documents (NDAs, employment contracts, clinical discharge notes, payroll/SecOps memos) without leaking a single byte of confidential PII or credentials to the cloud.**

Instead of treating hybrid AI as a simple single-switch fallback, VeilDesk implements a **Split-Brain Hybrid Pipeline** powered at runtime by **`firebase/ai`** (`GoogleAIBackend`), deliberately orchestrating all three Firebase AI Logic `InferenceMode` tiers:

```mermaid
flowchart LR
    A["Raw Sensitive Doc (Browser RAM Only)"] --> B["Stage 1: Privacy Shield (ONLY_ON_DEVICE + Deterministic Guard)"]
    B --> C["Local Reversible Token Vault ([PERSON_1], [ORG_1], [SECRET_KEY_1])"]
    C --> D["Pre-Flight Zero-Leak Firewall (Hard-Blocks Any Unmasked Secret)"]
    D --> E["Stage 2: Quick Risk Triage (PREFER_ON_DEVICE -> Cloud Fallback)"]
    D --> F["Stage 3: Deep Redline Negotiator (PREFER_IN_CLOUD -> Offline Nano Fallback)"]
    F --> G["Local Re-Hydration Engine (Restores Real Names Strictly In-Browser)"]
```

---

## Why Hybrid Inference Is Architecturally Mandatory Here

| Approach | What Breaks |
| :--- | :--- |
| **Cloud-Only AI** | Violates NDAs, HIPAA/GDPR, and security policies by transmitting client names, SSNs, salaries, and live API keys to remote servers; fails completely when offline. |
| **On-Device-Only AI** | Local models (Gemini Nano) excel at fast private entity extraction and instant offline triage, but cannot match frontier cloud models (`gemini-3.8-flash`) on deep legal clause redlining and persuasive negotiation drafting. |
| **VeilDesk Split-Brain Hybrid (`firebase/ai`)** | Keeps **100% of raw PII on-device** (`ONLY_ON_DEVICE`), runs zero-cost instant/offline risk triage (`PREFER_ON_DEVICE`), sends **only Zero-Leak-verified anonymized tokens** to Gemini Cloud (`PREFER_IN_CLOUD`) with automatic offline fallback, and re-hydrates real names locally! |

---

## Firebase AI Logic Runtime Implementation

All AI calls go directly through `firebase/ai` (`v13.4.0`):
- **Core Entrypoint:** [`src/lib/hybridEngine.ts`](src/lib/hybridEngine.ts) & [`src/lib/firebaseConfig.ts`](src/lib/firebaseConfig.ts)
- **SDK Features Used at Runtime:**
  - `getAI(app, { backend: new GoogleAIBackend() })` + optional `initializeAppCheck(..., ReCaptchaV3Provider)`
  - `model.initializeDeviceModel(onDownloadProgress)` — live on-device Gemini Nano warm-up & download progress bar on user click
  - `InferenceMode.ONLY_ON_DEVICE` — hard-locked Stage 1 semantic PII extraction (never leaks raw text to cloud)
  - `InferenceMode.PREFER_ON_DEVICE` — Stage 2 offline-first quick triage with seamless cloud fallback for non-Nano browsers
  - `InferenceMode.PREFER_IN_CLOUD` — Stage 3 deep clause redlining & counter-proposal email on strictly redacted payloads, with graceful degradation to Nano when offline
  - Separate `onDeviceParams` (Chrome Prompt API `responseConstraint` JSON schemas) and `inCloudParams` (Firebase `Schema` structured JSON + configurable Gemini Cloud model)
  - Live **`result.response.inferenceSource`** (`on_device` vs `in_cloud`) telemetry audit log, latency tracking, and Cloud Cost Avoided meter

---

## Key Features for Judges & Evaluators

1. **Three 1-Click Realistic Scenarios:**
   - *Freelance Software NDA Trap* (hidden background IP grab, 36-month global non-compete, uncapped indemnity, leaked `sk_live_...` staging key)
   - *Clinical Discharge PHI* (Warfarin + Ibuprofen bleeding interaction, missing INR test, patient SSN/MRN)
   - *Internal Payroll & SecOps Incident Memo* (AWS/Stripe live keys, salary dump, 25% SLA credit cliff)
2. **Cloud Payload Inspector ("Wire Proof"):** Inspect the exact raw string dispatched to Firebase Cloud and verify that **0 raw secrets** cross the network boundary.
3. **Instant Local Re-Hydration Toggle:** Flip between **Raw Cloud Output (`[ORG_1]`, `[PERSON_1]`)** and **Re-hydrated Local View (real names)** in 1 click.
4. **100% Local Multi-Format Document Ingestion (Zero Raw Uploads):** Drag-and-drop **PDFs (including scanned PDFs)**, **Word (`.docx`)**, **Excel (`.xlsx/.xls/.csv`)**, and **Images/Photos (`.png/.jpg/.webp`)** — parsed strictly inside browser memory using lazy-loaded `pdfjs-dist`, `mammoth`, `xlsx`, **On-Device Multimodal Gemini Nano Vision (`ONLY_ON_DEVICE`)**, and automatic local WebAssembly OCR (`tesseract.js`) fallback.
5. **Offline Mode Simulator + True PWA Service Worker:** Test offline `ONLY_ON_DEVICE` resilience with 1 click or by disconnecting Wi-Fi.

---

## Local Development & Verification

```bash
npm install
cp .env.example .env.local
# Fill in your free Firebase Spark project web config in .env.local
# (or paste it directly inside the app via the "Connect Firebase" button)
npm run test
npm run typecheck
npm run build
npm run dev
```

### Enabling On-Device Gemini Nano in Chrome (Desktop Chrome 139+)
1. Open `chrome://flags/#optimization-guide-on-device-model` &rarr; set to **Enabled BypassPerfRequirement**
2. Open `chrome://flags/#prompt-api-for-gemini-nano` &rarr; set to **Enabled**
3. Restart Chrome, open VeilDesk, and click **Warm Up** in the top header bar (calls `model.initializeDeviceModel()`).
4. On browsers without Gemini Nano, VeilDesk automatically falls back to Firebase Cloud on redacted payloads with zero errors.

---

## License

Licensed under the [Apache License 2.0](LICENSE).
