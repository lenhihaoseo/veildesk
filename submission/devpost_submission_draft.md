# Devpost Submission Draft — VeilDesk (`#BuildHybridAI 2026`)

## Project Title
**VeilDesk — Zero-Leak Privacy Firewall & Split-Brain Document Negotiator**

## Tagline (Short Description)
A Split-Brain Hybrid AI Web App & Chrome Side Panel Extension powered by Firebase AI Logic (`ONLY_ON_DEVICE` + `PREFER_ON_DEVICE` + `PREFER_IN_CLOUD`) that hides private details locally before auditing contracts, medical notes, and memos for hidden risks.

---

## Inspiration
Freelancers, finance teams, clinicians, and engineers want frontier cloud AI to catch predatory legal clauses, dangerous drug interactions, or enterprise SLA traps — **yet cannot upload raw NDAs, patient discharge notes, or payroll memos to cloud chatbots without breaking NDAs, HIPAA/GDPR, or exposing live credentials.** Conversely, small on-device models alone lack the legal depth needed to rewrite one-sided clauses and draft persuasive counter-proposals.

That tension revealed a product category where **hybrid inference is architecturally mandatory**: sensitive identifiers must remain strictly on-device, while deep clause reasoning runs only on cryptographically verified anonymized placeholders in the cloud.

## What it does
**VeilDesk** ships as both an offline-capable **Web App / PWA** and a **Manifest V3 Chrome Side Panel Extension**, powered by a single shared **Zero-Leak Core SDK (`src/core/`)** running a **3-stage Split-Brain Hybrid Pipeline**:

1. **Stage 1 — Local Privacy Shield (`InferenceMode.ONLY_ON_DEVICE`):**
   Combines a zero-latency deterministic firewall (SSNs, EINs, emails, phones, bank accounts, dollar amounts, API keys) with **Chrome's on-device Gemini Nano** semantic extraction and a **verbatim anti-hallucination filter** (`filterVerbatimEntities()`). Hard-locked to `ONLY_ON_DEVICE`, guaranteeing **0 bytes of raw unredacted data ever leave browser RAM**.
2. **Centralized Zero-Leak Egress Guard (`src/core/egressGuard.ts`):**
   Every outbound cloud prompt passes through one mandatory gate (`runThroughEgressGuard()`), checking exact, case-changed, and whitespace-collapsed leaks before attaching a **Web Crypto SHA-256 payload receipt** (`sha256:...`) and non-identifying **coarse financial magnitude bands** (e.g., `$48,500 USD` &rarr; `[AMOUNT_OR_ACCT_1]` with hint `five-figure ($10k-$100k)` so cloud AI judges liability proportionality accurately without seeing exact figures).
3. **Stage 2 — Instant Hybrid Quick Triage (`InferenceMode.PREFER_ON_DEVICE`):**
   Produces an immediate risk score and executive summary locally on Gemini Nano (0 USD, offline-ready), seamlessly falling back to Firebase Cloud (`gemini-3.5-flash-lite`) on anonymized text when Nano is unavailable.
4. **Stage 3 — Deep Clause Negotiator & Reply Email (`InferenceMode.PREFER_IN_CLOUD`):**
   Dispatches verified anonymized text to Firebase Cloud for clause-by-clause redlines and a tailored counter-proposal email (with automatic degradation to Gemini Nano when offline), then **restores real names locally inside browser memory** with a 1-click toggle.

### Built for Real Users & Fast Judge Verification
- **Calm 2-Step UX (Home &rarr; Review Workspace):** Drag-and-drop **PDFs (including scanned PDFs), Word (`.docx`), Excel (`.xlsx/.csv`), or Contract Photos (`.png/.jpg/.webp`)** — parsed 100% locally via lazy-loaded `pdfjs-dist`, `mammoth`, `xlsx`, **On-Device Multimodal Gemini Nano Vision (`ONLY_ON_DEVICE`)**, and local WebAssembly Tesseract OCR — or click any of **3 realistic examples** (`Freelance NDA`, `Hospital Discharge`, `Incident & SLA Memo`) to launch a live progressive review in 1 click.
- **Manifest V3 Chrome Side Panel Extension (`extension/`):** Open VeilDesk right beside Gmail, Google Docs, Upwork, or DocuSign and click **Scan Selection / Tab** to mask secrets locally and audit risks without switching tabs.
- **What Cloud Saw + Privacy & AI Log:** Inspect the exact raw outbound wire payload, verify the SHA-256 fingerprint, flip between **Real Names** and **Hidden Placeholders**, and audit live `result.response.inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`) latency and byte counts.

## How we built it (Firebase AI Logic Implementation)
Built with **React 19, TypeScript, Vite 7, Tailwind CSS v4**, and **`firebase@13.4.0` (`firebase/ai`)** using `GoogleAIBackend()` on a 0 USD Firebase Spark Free Tier project:
- **Core Runtime Engine:** [`src/core/hybridEngine.ts`](https://github.com/lenhihaoseo/veildesk/blob/main/src/core/hybridEngine.ts), [`src/core/egressGuard.ts`](https://github.com/lenhihaoseo/veildesk/blob/main/src/core/egressGuard.ts), [`src/lib/documentParser.ts`](https://github.com/lenhihaoseo/veildesk/blob/main/src/lib/documentParser.ts), and [`src/lib/firebaseConfig.ts`](https://github.com/lenhihaoseo/veildesk/blob/main/src/lib/firebaseConfig.ts).
- **All Three Hybrid Modes Used Deliberately:** `InferenceMode.ONLY_ON_DEVICE` (Stage 1 NER + Multimodal Image OCR), `InferenceMode.PREFER_ON_DEVICE` (Stage 2 triage), and `InferenceMode.PREFER_IN_CLOUD` (Stage 3 deep redlining with offline Nano fallback).
- **Environment-Specific Schemas:** Separate `onDeviceParams` (`expectedInputs`, `expectedOutputs`, `promptOptions.responseConstraint` JSON Schema for Chrome Prompt API) and `inCloudParams` (Firebase `Schema.object()` typed structured JSON).
- **On-Device Model Warm-Up & Telemetry:** Exposes `model.initializeDeviceModel(onProgress)` inside Engine Settings and reads live `result.response.inferenceSource` on every stage.
- **Automated Verification:** 10 Vitest unit & security tests covering canary secret leaks (case/whitespace evasion), verbatim anti-hallucination filtering, magnitude bands, SHA-256 egress receipts, JSON recovery, and local spreadsheet parsing.

## Challenges we ran into
- **Guaranteeing Zero Cloud Leaks on Fallback & Hallucinations:** Using `PREFER_ON_DEVICE` on raw text would leak PII on non-Nano browsers, while small on-device models can occasionally invent entities not present in the source. We solved both by hard-locking Stage 1 to `ONLY_ON_DEVICE`, filtering Nano outputs with `filterVerbatimEntities()`, and enforcing a single centralized `runThroughEgressGuard()` gate before every cloud dispatch.
- **Zero-Upload Multi-Format Support:** Real contracts arrive as PDFs, Word docs, spreadsheets, and phone photos. We engineered 100% client-side lazy-loaded parsers (`pdfjs-dist` with local worker + automatic scanned-PDF canvas OCR, `mammoth`, `xlsx`, On-Device Gemini Nano Vision, and WebAssembly `tesseract.js`) so raw files never leave the browser.
- **Shared Architecture Across Web App & MV3 Chrome Extension:** Structuring `src/core/` as a clean framework-agnostic SDK allowed both the GitHub Pages PWA and the Manifest V3 Chrome Side Panel Extension to share identical security invariants and Firebase AI Logic routing with a lean ~111 kB gzip extension bundle.

## Accomplishments that we're proud of
- Turning Hybrid Inference into a **provable Zero-Leak security architecture** that anyone can understand on first load and cryptographically verify via **What Cloud Saw** (`sha256:...` receipt) and the **Real Names &harr; Hidden Placeholders** toggle.
- Shipping a complete, production-feel product — **Web PWA + Manifest V3 Chrome Side Panel Extension + 10 automated security tests** — running cleanly on **0 USD Firebase Spark Free Tier** under Apache-2.0.

## What we learned
True hybrid AI shines when each `InferenceMode` enforces a concrete trust and capability boundary: **private & high-frequency on-device (`ONLY_ON_DEVICE` / `PREFER_ON_DEVICE`)**, **deep & anonymized in-cloud (`PREFER_IN_CLOUD`)**, joined by a single auditable egress firewall.

## What's next for VeilDesk
- Publishing the Manifest V3 Chrome Side Panel Extension to the Chrome Web Store with per-domain auto-detection for DocuSign, Gmail, and Upwork contracts.
- Exporting tracked redlines directly back to `.docx` Track Changes and adding multi-language OCR packs (Vietnamese, Japanese, European legal scripts).

---

## Submission Checklist
- **Public GitHub Repo (Apache-2.0):** `https://github.com/lenhihaoseo/veildesk`
- **Live Working Demo URL (HTTPS PWA):** `https://lenhihaoseo.github.io/veildesk/`
- **YouTube Demo Video (<= 3 min, English + Subtitles):** *(upload `submission/video/VeilDesk_Demo_1080p_Subtitled.mp4`)*
- **Built With:** `firebase`, `firebase-ai-logic`, `gemini-nano`, `gemini`, `chrome-built-in-ai`, `chrome-extension`, `react`, `typescript`, `tailwindcss`, `vite`, `pwa`
