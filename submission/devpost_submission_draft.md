# Devpost Submission Draft — VeilDesk (`#BuildHybridAI 2026`)

## Project Title
**VeilDesk — Zero-Leak Privacy Firewall & Split-Brain Document Negotiator**

## Tagline (Short Description)
A Split-Brain Hybrid AI Chrome Web App powered by Firebase AI Logic (`ONLY_ON_DEVICE` + `PREFER_ON_DEVICE` + `PREFER_IN_CLOUD`) that lets you audit sensitive contracts, clinical notes, and SecOps memos without leaking a single byte of PII to the cloud.

---

## Inspiration
Freelancers, healthcare staff, finance teams, and engineers all want frontier cloud AI to catch hidden legal traps, drug interactions, or SLA compliance cliffs in confidential documents — **yet cannot paste raw NDAs, patient discharge notes, or payroll memos into cloud chatbots without violating NDAs, HIPAA/GDPR, or leaking live API keys.** Conversely, small on-device models alone lack the deep legal and negotiation reasoning required to draft airtight redlines and counter-proposals.

That tension revealed an architecture where **hybrid AI is not an optional optimization — it is strictly mandatory**: sensitive identifiers must stay on-device, while deep reasoning operates only on verified anonymized tokens in the cloud.

## What it does
**VeilDesk** is an offline-capable Chrome Web App / PWA implementing a **3-stage Split-Brain Hybrid Pipeline**:

1. **Stage 1 — Zero-Leak On-Device Privacy Shield (`InferenceMode.ONLY_ON_DEVICE`):**
   Combines a zero-latency deterministic firewall (SSNs, EINs, emails, phones, bank routing/accounts, dollar figures, `sk_live_`/`AKIA` secrets) with **Chrome's on-device Gemini Nano** semantic entity extraction (`PERSON`, `ORG`, `ADDRESS`). Hard-locked to `ONLY_ON_DEVICE`, guaranteeing **0 bytes of raw unredacted data ever leave browser RAM**.
2. **Stage 2 — Instant Offline-Ready Risk Triage (`InferenceMode.PREFER_ON_DEVICE`):**
   Runs fast, zero-cost risk scoring and red-flag detection locally on Gemini Nano (even completely offline) on the redacted document, and seamlessly falls back to Firebase Cloud (`gemini-3.5-flash-lite`) on browsers without on-device AI.
3. **Stage 3 — Deep Redacted Negotiator (`InferenceMode.PREFER_IN_CLOUD`):**
   Executes a mandatory **Pre-Flight Zero-Leak Audit** (hard-blocking dispatch if any active secret appears in the outbound payload), sends **only `[TOKEN]`-masked text** to Firebase Cloud (`gemini-3.8-flash` with resilient `gemini-3.5-flash-lite` fallback — and graceful on-device Nano degradation if offline), returns structured JSON clause findings, redline rewrites, and a negotiation email, then **re-hydrates real names locally inside browser memory**.

### Judge-Friendly Verification Tools Built Right Into the UI
- **Cloud Payload Inspector ("Wire Proof"):** Inspect the exact raw text string dispatched over the network to Firebase Cloud — 0 real names, SSNs, salaries, or secret keys.
- **1-Click Local Re-Hydration Toggle:** Flip results instantly between *Raw Cloud Output (`[ORG_1]`, `[PERSON_1]`)* and *Re-hydrated Local View (real names)*.
- **Live Hybrid Telemetry Strip & Audit Trace:** Displays real `result.response.inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`), requested `InferenceMode`, latency (ms), cloud bytes sent, and Cloud Cost Avoided.
- **3 Realistic 1-Click Test Scenarios + 100% Local Multi-Format Upload:** Freelance NDA IP Trap, Clinical Discharge PHI (Warfarin + Ibuprofen interaction), and SecOps Payroll/API Key Incident Memo — PLUS drag-and-drop local client-side parsing for **PDFs (including scanned PDFs), Word (`.docx`), Excel (`.xlsx/.csv`), and Contract Photos/Images (`.png/.jpg/.webp`)** via **On-Device Multimodal Gemini Nano Vision (`ONLY_ON_DEVICE`)** with automatic **local WebAssembly Tesseract OCR** fallback (0 raw bytes ever uploaded).

## How we built it (Firebase AI Logic Implementation)
Built with **React 19, TypeScript, Vite, Tailwind CSS v4**, and **`firebase@13.4.0` (`firebase/ai`)** using `GoogleAIBackend()` on a free-tier Firebase Spark project:
- **Runtime SDK Integration:** [`src/lib/hybridEngine.ts`](https://github.com/lenhihaoseo/veildesk/blob/main/src/lib/hybridEngine.ts) and [`src/lib/firebaseConfig.ts`](https://github.com/lenhihaoseo/veildesk/blob/main/src/lib/firebaseConfig.ts).
- **All Three Hybrid Modes Used Deliberately:** `InferenceMode.ONLY_ON_DEVICE`, `InferenceMode.PREFER_ON_DEVICE`, and `InferenceMode.PREFER_IN_CLOUD`.
- **Environment-Specific Params:** Separate `onDeviceParams` (`expectedInputs`, `expectedOutputs`, `promptOptions.responseConstraint` JSON Schema for Chrome Prompt API) and `inCloudParams` (Firebase `Schema` typed structured JSON output + model configuration).
- **On-Device Model Warm-Up:** Exposes `model.initializeDeviceModel(onDownloadProgress)` via a user-gesture **Warm Up** button in the header with live download progress tracking.
- **Real Telemetry & Resilience:** Reads `result.response.inferenceSource` (`InferenceSource.ON_DEVICE` vs `InferenceSource.IN_CLOUD`) on every response, pairs it with optional `initializeAppCheck(..., ReCaptchaV3Provider)`, and caches the app shell via `/sw.js` for true offline PWA usage.

## Challenges we ran into
- **Preventing Accidental Cloud Leaks on Fallback:** Using `PREFER_ON_DEVICE` on raw text would silently leak PII to the cloud on non-Nano browsers. We solved this by splitting extraction into a hard-locked `ONLY_ON_DEVICE` stage plus a deterministic pre-flight substring firewall (`verifyZeroLeak()`) that hard-blocks any cloud call if an unmasked secret survives.
- **Structured JSON Parity Across Nano and Cloud:** On-device Gemini Nano uses Chrome Prompt API `responseConstraint` JSON Schema while Cloud Gemini uses Firebase `Schema.object()`. We configured both independently via `onDeviceParams` and `inCloudParams` alongside a resilient JSON parser.
- **Peak-Demand Cloud Resilience:** During live testing, `gemini-3.8-flash` hit transient 500 high-demand spikes; we engineered a resilient fallback chain to `gemini-3.5-flash-lite` so evaluators never experience broken demos.

## Accomplishments that we're proud of
- Turning Hybrid Inference from a vague fallback checkbox into a **provable Zero-Leak security architecture** that anyone can visually verify in 10 seconds via the Wire Proof tab and Re-Hydration toggle.
- Running cleanly on **0 USD Firebase Spark Free Tier** with live deployed HTTPS demo, Apache-2.0 open-source repo, automated Vitest unit tests, and full PWA offline support.

## What we learned
True hybrid AI shines when you align each `InferenceMode` with an explicit security, cost, and capability boundary: **private & high-frequency on-device (`ONLY_ON_DEVICE` / `PREFER_ON_DEVICE`)**, **deep & anonymized in-cloud (`PREFER_IN_CLOUD`)**.

## What's next for VeilDesk
- Packaging VeilDesk as a Manifest V3 **Chrome Side Panel Extension** so users can highlight clauses directly inside Gmail, Google Docs, or DocuSign and run the Split-Brain firewall inline.
- Adding multi-language OCR packs (Vietnamese, Japanese, European legal scripts) and side-by-side Word `.docx` Track Changes export so users can download redlined agreements directly.

---

## Submission Checklist
- **Public GitHub Repo (Apache-2.0):** `https://github.com/lenhihaoseo/veildesk`
- **Live Working Demo URL (HTTPS PWA):** `https://lenhihaoseo.github.io/veildesk/`
- **YouTube Demo Video (<= 3 min, English + Subtitles):** *(upload `submission/video/VeilDesk_Demo_1080p_Subtitled.mp4`)*
- **Built With:** `firebase`, `firebase-ai-logic`, `gemini-nano`, `gemini`, `chrome-built-in-ai`, `react`, `typescript`, `tailwindcss`, `vite`, `pwa`
