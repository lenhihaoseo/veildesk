# VeilDesk — Zero-Leak Privacy Firewall & Split-Brain Document Negotiator

[![License](https://img.shields.io/badge/License-Apache_2.0-emerald.svg)](LICENSE)
[![Firebase AI Logic](https://img.shields.io/badge/Firebase_AI_Logic-v13.4.0_Hybrid_SDK-sky.svg)](https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference)
[![#BuildHybridAI 2026](https://img.shields.io/badge/%23BuildHybridAI-2026_Hackathon-amber.svg)](https://firebasehybridaihackathon.devpost.com/)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages_HTTPS-10b981.svg)](https://lenhihaoseo.github.io/veildesk/)

> **Live Web App (Zero Setup):** [https://lenhihaoseo.github.io/veildesk/](https://lenhihaoseo.github.io/veildesk/)  
> **Ships as:** Offline-capable **Web App / PWA** + **Manifest V3 Chrome Side Panel Extension** powered by one shared Zero-Leak Core SDK (`src/core/`).

**VeilDesk** solves a real daily dilemma for freelancers, legal/finance teams, and clinicians: **how to use frontier cloud Gemini reasoning on sensitive documents (NDAs, employment contracts, medical discharge summaries, security/payroll memos) without leaking a single byte of confidential PII or API keys to the cloud.**

Instead of treating hybrid inference as a simple fallback toggle, VeilDesk implements a **Split-Brain Hybrid Pipeline** powered at runtime by **`firebase/ai`** (`GoogleAIBackend`), backed by a **centralized Zero-Leak Egress Guard** and **cryptographic SHA-256 outbound receipts**:

```mermaid
flowchart LR
    A["Web App (PDF / Word / Excel / Photo / Text) or Chrome Side Panel (Active Tab)"] --> B["Stage 1: Local Privacy Shield (ONLY_ON_DEVICE + Deterministic + Verbatim Filter)"]
    B --> C["Local Reversible Vault ([PERSON_1], [ORG_1], [AMOUNT_OR_ACCT_1])"]
    C --> D["Centralized Egress Guard (verifyZeroLeak + SHA-256 Receipt + Coarse Magnitude Bands)"]
    D --> E["Stage 2: Quick Risk Triage (PREFER_ON_DEVICE -> Cloud Fallback)"]
    D --> F["Stage 3: Deep Redlines & Reply Email (PREFER_IN_CLOUD -> Offline Nano Fallback)"]
    F --> G["Local Re-Hydration (Restores Real Names Strictly In-Browser)"]
```

---

## Where Firebase AI Logic Is Called (Judge Quick Map)

Every AI call in both the Web App and Chrome Side Panel Extension routes through **`firebase/ai` (`v13.4.0`)**:

| Firebase AI Logic Capability | Exact Code Location | Purpose in VeilDesk |
| :--- | :--- | :--- |
| `getAI(app, { backend: new GoogleAIBackend() })` + optional `initializeAppCheck` | [`src/lib/firebaseConfig.ts#L89-L141`](src/lib/firebaseConfig.ts#L89-L141) | Initializes Firebase AI Logic with live runtime config & Spark Free Tier support. |
| `model.initializeDeviceModel(onProgress)` | [`src/core/hybridEngine.ts#L168-L195`](src/core/hybridEngine.ts#L168-L195) | User-gesture Chrome Gemini Nano warm-up with live download percentage. |
| `InferenceMode.ONLY_ON_DEVICE` (Text NER) | [`src/core/hybridEngine.ts#L209-L320`](src/core/hybridEngine.ts#L209-L320) | Hard-locked Stage 1 semantic PII extraction + verbatim anti-hallucination filter (`0 bytes` to cloud). |
| `InferenceMode.ONLY_ON_DEVICE` (Multimodal Vision) | [`src/lib/documentParser.ts#L34-L72`](src/lib/documentParser.ts#L34-L72) | Local contract/photo OCR via On-Device Gemini Nano Vision (falls back locally to WebAssembly Tesseract, never cloud). |
| `InferenceMode.PREFER_ON_DEVICE` | [`src/core/hybridEngine.ts#L326-L473`](src/core/hybridEngine.ts#L326-L473) | Stage 2 instant offline-first risk triage; falls back to Cloud only through `runThroughEgressGuard()`. |
| `InferenceMode.PREFER_IN_CLOUD` | [`src/core/hybridEngine.ts#L480-L645`](src/core/hybridEngine.ts#L480-L645) | Stage 3 deep clause redlining & negotiation reply with automatic offline Nano degradation + transient retry. |
| Centralized Egress Gate + SHA-256 Receipts | [`src/core/egressGuard.ts#L13-L78`](src/core/egressGuard.ts#L13-L78) | Single mandatory outbound firewall (`verifyZeroLeak` + `computePayloadFingerprint`) hard-blocking any unmasked secret. |
| `result.response.inferenceSource` | [`src/core/hybridEngine.ts#L27-L31`](src/core/hybridEngine.ts#L27-L31) | Live `ON_DEVICE` vs `IN_CLOUD` telemetry logged in the **Privacy & AI Log** tab. |

---

## Core Engineering & Product Highlights

1. **Calm 2-Step User Experience (Home &rarr; Review Workspace):**
   - Plain-English **Home Screen**: drag-and-drop any **PDF (including scanned PDFs)**, **Word (`.docx`)**, **Excel (`.xlsx/.xls/.csv`)**, or **Image/Photo**, paste text, or click any of **3 realistic examples** (`Freelance NDA`, `Hospital Discharge`, `Incident & SLA Memo`) to launch analysis in 1 click.
   - Progressive results stream onto screen: instant local masking (&lt;50ms) &rarr; quick risk score &amp; summary (~2.5s) &rarr; full clause redlines &amp; ready-to-send reply email (~6s).
2. **Provable Security Guarantees (`src/core/`):**
   - **Centralized `egressGuard.ts`:** Every cloud dispatch runs through `runThroughEgressGuard()`, checking exact, case-changed, and whitespace-collapsed secret leaks before generating a Web Crypto `sha256:...` outbound payload receipt.
   - **Verbatim Anti-Hallucination Filter (`filterVerbatimEntities`):** Automatically discards any entity predicted by small on-device models that does not appear verbatim in the source text or matches generic legal stopwords.
   - **Coarse Financial Magnitude Bands (`describeFinancialMagnitude`):** Strips exact figures like `$48,500 USD` &rarr; `[AMOUNT_OR_ACCT_1]` while supplying safe range context (`five-figure ($10k-$100k)`) so cloud counsel evaluates proportionality accurately without ever seeing real numbers.
   - **What Cloud Saw + Local Re-Hydration:** Inspect the exact outbound wire payload &amp; SHA-256 fingerprint, and flip the generated reply email between **Real Names** and **Hidden Placeholders** locally.
3. **Manifest V3 Chrome Side Panel Extension (`extension/`):**
   - Compiled directly from the exact same `src/core/` SDK via `npm run build:extension`.
   - Open the Side Panel beside **Gmail, Google Docs, Upwork, or DocuSign** and click **Scan Selection / Tab** to grab selected text or page content strictly in browser RAM, mask secrets locally, audit risks, and copy a re-hydrated reply without leaving your tab.

---

## Repository Architecture

```text
src/
  core/
    privacyVault.ts      # Deterministic regex + heuristic guard + verbatim filter + magnitude bands
    egressGuard.ts       # Centralized Zero-Leak Egress Firewall + Web Crypto SHA-256 receipts
    egressGuard.test.ts  # Canary leak, verbatim filter, magnitude band & SHA-256 unit tests
    hybridEngine.ts      # Firebase AI Logic 3-tier Split-Brain pipeline & progressive orchestrator
    index.ts             # Unified Core SDK export shared by Web App & Chrome Extension
  lib/
    firebaseConfig.ts    # getAI(GoogleAIBackend), App Check, runtime config & capability check
    documentParser.ts    # 100% local PDF/Word/Excel/Image parser (Nano Vision + local WASM OCR)
  components/            # HomeScreen, HeaderBar, DocumentPane, ReviewPane, ExtensionModal, ConfigModal
extension/
  public/manifest.json   # Manifest V3 Chrome Side Panel Extension (activeTab, scripting, sidePanel)
  background.ts          # Opens VeilDesk Side Panel on toolbar icon click
  sidepanel.tsx          # Compact Side Panel UI importing directly from src/core/
```

---

## Local Development, Tests & Chrome Extension Install

```bash
npm install
cp .env.example .env.local
# Optional: fill in your free Firebase Spark project web config in .env.local
# (or paste it inside the app via the "Engine" button)

npm run test             # Runs all 10 unit & canary leak tests (Vitest)
npm run typecheck        # Strict TypeScript check across src/ and extension/
npm run build            # Builds Web App / PWA -> dist/
npm run build:extension  # Builds Manifest V3 Chrome Side Panel Extension -> dist-extension/
npm run dev              # Local dev server
```

### Installing the Chrome Side Panel Extension (Unpacked)
1. Run `npm run build:extension` to produce `dist-extension/`.
2. Open `chrome://extensions` in Google Chrome.
3. Toggle **Developer mode** ON &rarr; click **Load unpacked** &rarr; select the `dist-extension/` folder.
4. Click the **VeilDesk** icon in Chrome's toolbar on any contract, email, or webpage to launch the Side Panel.

### Enabling On-Device Gemini Nano in Desktop Chrome (Chrome 139+)
1. Open `chrome://flags/#optimization-guide-on-device-model` &rarr; **Enabled BypassPerfRequirement**
2. Open `chrome://flags/#prompt-api-for-gemini-nano` &rarr; **Enabled**
3. Restart Chrome, open VeilDesk &rarr; click **Engine** &rarr; **Warm Up** (invokes `model.initializeDeviceModel()`).
4. On browsers without local Gemini Nano weights, VeilDesk enforces `ONLY_ON_DEVICE` local protection for Stage 1 and seamlessly routes verified redacted text to Firebase Cloud.

---

## License

Licensed under the [Apache License 2.0](LICENSE).
