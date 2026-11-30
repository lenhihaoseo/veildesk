import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  Schema,
  type GenerativeModel,
  type HybridParams,
} from "firebase/ai";
import type {
  ActualInferenceSource,
  ClauseFinding,
  DeepAuditResult,
  QuickTriageResult,
  TelemetryEvent,
  VaultCategory,
  VaultEntry,
} from "../types/hybrid";
import { getFirebaseAIContext } from "../lib/firebaseConfig";
import { parseModelJson } from "../lib/jsonParser";
import { runThroughEgressGuard } from "./egressGuard";
import {
  buildVaultEntries,
  describeFinancialMagnitude,
  fallbackHeuristicEntities,
  filterVerbatimEntities,
  redactText,
  scanDeterministicEntities,
} from "./privacyVault";

function mapInferenceSource(src: InferenceSource | undefined): ActualInferenceSource {
  if (src === InferenceSource.ON_DEVICE) return "ON_DEVICE";
  if (src === InferenceSource.IN_CLOUD) return "IN_CLOUD";
  return "IN_CLOUD";
}

function makeTelemetryId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function estimateCloudCostSaved(rawBytes: number, actualSource: ActualInferenceSource): number {
  if (actualSource !== "ON_DEVICE") return 0;
  const approxTokens = Math.max(250, Math.ceil(rawBytes / 3.8));
  return Number(((approxTokens / 1_000_000) * 0.45 + 0.0008).toFixed(5));
}

function buildMagnitudeHints(vault: VaultEntry[]): string {
  const hints: string[] = [];
  for (const entry of vault) {
    if (!entry.enabled || entry.category !== "FINANCIAL") continue;
    const band = describeFinancialMagnitude(entry.original);
    if (band) {
      hints.push(`${entry.token} is in the ${band} range`);
    }
  }
  if (hints.length === 0) return "";
  return `Non-identifying magnitude bands (exact figures masked): ${hints.join("; ")}.`;
}

function formatHelpfulCloudError(stageName: string, rawMsg: string, cloudConfigured: boolean): string {
  if (/API_KEY_HTTP_REFERRER_BLOCKED|Requests from referer/i.test(rawMsg)) {
    return `${stageName}: Cloud API key is domain-locked to the hosted web app. Switch to Offline Mode (Gemini Nano) or paste your own Firebase config in Engine Settings to run cloud inference from this origin.`;
  }
  if (!cloudConfigured) {
    return `${stageName}: Neither Chrome Gemini Nano nor Firebase Cloud is active yet. Open Engine Settings to connect a free Firebase Spark config or warm up Gemini Nano. (${rawMsg})`;
  }
  return `${stageName} failed: ${rawMsg}`;
}

const ON_DEVICE_BASE_CREATE_OPTIONS = {
  expectedInputs: [{ type: "text" as const, languages: ["en"] }],
  expectedOutputs: [{ type: "text" as const, languages: ["en"] }],
};

// JSON Schema for Stage 1: On-Device Semantic PII Entity Extraction
const ENTITY_JSON_SCHEMA = {
  type: "object",
  properties: {
    entities: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          category: { type: "string", enum: ["PERSON", "ORG", "ADDRESS", "MEDICAL_ID", "FINANCIAL"] },
        },
        required: ["text", "category"],
      },
    },
  },
  required: ["entities"],
};

// JSON Schema for Stage 2: Hybrid Quick Triage (PREFER_ON_DEVICE)
const QUICK_TRIAGE_JSON_SCHEMA = {
  type: "object",
  properties: {
    riskLevel: { type: "string", enum: ["CRITICAL", "HIGH", "MODERATE", "LOW"] },
    riskScore: { type: "number" },
    summary: { type: "string" },
    redFlags: { type: "array", items: { type: "string" } },
    recommendedAction: { type: "string" },
  },
  required: ["riskLevel", "riskScore", "summary", "redFlags", "recommendedAction"],
};

const QUICK_TRIAGE_CLOUD_SCHEMA = Schema.object({
  properties: {
    riskLevel: Schema.enumString({ enum: ["CRITICAL", "HIGH", "MODERATE", "LOW"] }),
    riskScore: Schema.integer(),
    summary: Schema.string(),
    redFlags: Schema.array({ items: Schema.string() }),
    recommendedAction: Schema.string(),
  },
});

// JSON Schema for Stage 3: Deep Negotiator (PREFER_IN_CLOUD)
const DEEP_AUDIT_JSON_SCHEMA = {
  type: "object",
  properties: {
    riskScore: { type: "number" },
    verdict: { type: "string" },
    executiveSummary: { type: "string" },
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: ["critical", "high", "medium", "low"] },
          title: { type: "string" },
          excerpt: { type: "string" },
          whyRisky: { type: "string" },
          suggestedRewrite: { type: "string" },
        },
        required: ["severity", "title", "excerpt", "whyRisky", "suggestedRewrite"],
      },
    },
    negotiationEmailSubject: { type: "string" },
    negotiationEmailBody: { type: "string" },
  },
  required: [
    "riskScore",
    "verdict",
    "executiveSummary",
    "findings",
    "negotiationEmailSubject",
    "negotiationEmailBody",
  ],
};

const DEEP_AUDIT_CLOUD_SCHEMA = Schema.object({
  properties: {
    riskScore: Schema.integer(),
    verdict: Schema.string(),
    executiveSummary: Schema.string(),
    findings: Schema.array({
      items: Schema.object({
        properties: {
          severity: Schema.enumString({ enum: ["critical", "high", "medium", "low"] }),
          title: Schema.string(),
          excerpt: Schema.string(),
          whyRisky: Schema.string(),
          suggestedRewrite: Schema.string(),
        },
      }),
    }),
    negotiationEmailSubject: Schema.string(),
    negotiationEmailBody: Schema.string(),
  },
});

/**
 * Trigger explicit on-device Gemini Nano initialization/download on user gesture
 * using the official Firebase AI Logic `GenerativeModel.initializeDeviceModel()` API.
 */
export async function warmupOnDeviceModel(
  onProgress?: (progress: number) => void
): Promise<{ ready: boolean; message: string }> {
  const { ai } = getFirebaseAIContext();
  const params: HybridParams = {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: ON_DEVICE_BASE_CREATE_OPTIONS,
    },
  };
  const model: GenerativeModel = getGenerativeModel(ai, params);

  try {
    await model.initializeDeviceModel((progressValue) => {
      onProgress?.(progressValue);
    });
    return {
      ready: true,
      message: "Chrome Gemini Nano initialized via Firebase AI Logic SDK.",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ready: false,
      message: `On-device model unavailable on this browser (${msg}). Hybrid Cloud fallback remains ready.`,
    };
  }
}

export interface PrivacyShieldStageOutput {
  vault: VaultEntry[];
  redactedText: string;
  telemetry: TelemetryEvent;
  nanoUsed: boolean;
  statusNote: string;
}

/**
 * STAGE 1 — ZERO-LEAK PRIVACY SHIELD (`InferenceMode.ONLY_ON_DEVICE`)
 * Hard-locked to on-device execution so raw unredacted secrets NEVER leave the browser.
 * Combines deterministic regex guards + Gemini Nano semantic NER + verbatim anti-hallucination filter.
 */
export async function runPrivacyShieldStage(
  rawDocument: string,
  existingVault: VaultEntry[] = []
): Promise<PrivacyShieldStageOutput> {
  const startedAt = performance.now();
  const rawBytes = new TextEncoder().encode(rawDocument).length;

  // Step 1A: Deterministic guaranteed guard (0ms, catches keys, SSNs, emails, amounts, bank numbers)
  const deterministicHits = scanDeterministicEntities(rawDocument);

  // Step 1B: Semantic PII NER via Firebase AI Logic `ONLY_ON_DEVICE`
  const { ai } = getFirebaseAIContext();
  const onDeviceModel = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: ON_DEVICE_BASE_CREATE_OPTIONS,
      promptOptions: {
        responseConstraint: ENTITY_JSON_SCHEMA,
      },
    },
  });

  const nerPrompt = [
    "You are an on-device privacy redaction firewall. Extract ONLY specific proper names of people, companies/organizations/clinics, street addresses, or project codenames from the document below.",
    "Do NOT include generic legal terms or common nouns. Return exact substrings copied verbatim from the text.",
    'Respond strictly as JSON: {"entities":[{"text":"exact substring","category":"PERSON|ORG|ADDRESS|MEDICAL_ID|FINANCIAL"}]}',
    "",
    "DOCUMENT:",
    rawDocument.slice(0, 3600),
  ].join("\n");

  let nanoEntities: Array<{ original: string; category: VaultCategory; origin: "ON_DEVICE_NANO" }> = [];
  let actualSource: ActualInferenceSource = "LOCAL_FALLBACK";
  let modelLabel = "Local Deterministic + Heuristic Guard";
  let statusNote = "";
  let nanoUsed = false;

  try {
    const result = await onDeviceModel.generateContent(nerPrompt);
    actualSource = mapInferenceSource(result.response.inferenceSource);
    modelLabel = "Chrome Gemini Nano (ONLY_ON_DEVICE)";
    nanoUsed = true;

    const parsed = parseModelJson<{
      entities?: Array<{ text?: string; category?: string }>;
    }>(result.response.text());

    const allowedCats = new Set<VaultCategory>([
      "PERSON",
      "ORG",
      "ADDRESS",
      "MEDICAL_ID",
      "FINANCIAL",
    ]);

    const rawCandidates: Array<{
      original: string;
      category: VaultCategory;
      origin: "ON_DEVICE_NANO";
    }> = [];

    if (parsed?.entities && Array.isArray(parsed.entities)) {
      for (const item of parsed.entities) {
        if (!item?.text || item.text.trim().length < 2) continue;
        const cat = (item.category?.toUpperCase() || "ORG") as VaultCategory;
        rawCandidates.push({
          original: item.text.trim(),
          category: allowedCats.has(cat) ? cat : "ORG",
          origin: "ON_DEVICE_NANO",
        });
      }
    }

    // Verbatim anti-hallucination gate: discard anything Nano invented outside rawDocument
    nanoEntities = filterVerbatimEntities(rawDocument, rawCandidates) as Array<{
      original: string;
      category: VaultCategory;
      origin: "ON_DEVICE_NANO";
    }>;

    const droppedCount = rawCandidates.length - nanoEntities.length;
    statusNote =
      droppedCount > 0
        ? `Gemini Nano verified ${nanoEntities.length} verbatim entities locally (${droppedCount} non-verbatim dropped; 0 bytes sent to cloud).`
        : `Gemini Nano discovered ${nanoEntities.length} verbatim entities locally (0 bytes sent to cloud).`;
  } catch (err) {
    // Strictly never fall back to cloud for unredacted text!
    const reason = err instanceof Error ? err.message : "On-device Nano unavailable";
    statusNote = `ONLY_ON_DEVICE enforced: raw text kept strictly local (${reason.slice(0, 85)}). Local deterministic + heuristic guard applied.`;
  }

  const heuristicHits = fallbackHeuristicEntities(rawDocument);
  const manualEntries = existingVault.filter((e) => e.origin === "USER_MANUAL");

  const vault = buildVaultEntries(
    rawDocument,
    [...deterministicHits, ...nanoEntities, ...heuristicHits],
    manualEntries
  );

  const redacted = redactText(rawDocument, vault);
  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

  const telemetry: TelemetryEvent = {
    id: makeTelemetryId(),
    timestamp: new Date().toLocaleTimeString(),
    stage: "PRIVACY_SHIELD",
    label: "Stage 1 · Local Privacy Shield",
    requestedMode: "ONLY_ON_DEVICE",
    actualSource,
    latencyMs,
    rawBytesProcessed: rawBytes,
    cloudBytesSent: 0,
    entitiesShielded: vault.filter((v) => v.enabled).length,
    estimatedCloudCostSavedUsd: estimateCloudCostSaved(rawBytes, actualSource),
    modelLabel,
    note: statusNote,
  };

  return {
    vault,
    redactedText: redacted,
    telemetry,
    nanoUsed,
    statusNote,
  };
}

/**
 * STAGE 2 — HYBRID QUICK TRIAGE (`InferenceMode.PREFER_ON_DEVICE`)
 * Runs on Chrome Gemini Nano locally (0 USD, works offline!) and seamlessly falls back
 * to Firebase Cloud Gemini ONLY AFTER passing through the centralized `runThroughEgressGuard()`.
 */
export async function runQuickHybridTriage(
  redactedDocument: string,
  vault: VaultEntry[],
  forceOfflineLocal: boolean = false
): Promise<{
  result: QuickTriageResult;
  telemetry: TelemetryEvent;
}> {
  const startedAt = performance.now();
  const { ai, cloudConfigured, cloudModel } = getFirebaseAIContext();
  const requestedMode = forceOfflineLocal ? "ONLY_ON_DEVICE" : "PREFER_ON_DEVICE";
  const sdkMode = forceOfflineLocal
    ? InferenceMode.ONLY_ON_DEVICE
    : InferenceMode.PREFER_ON_DEVICE;

  const cloudCandidates = Array.from(new Set(["gemini-3.5-flash-lite", cloudModel]));

  const buildTriageModel = (targetCloudModel: string) =>
    getGenerativeModel(ai, {
      mode: sdkMode,
      onDeviceParams: {
        createOptions: ON_DEVICE_BASE_CREATE_OPTIONS,
        promptOptions: {
          responseConstraint: QUICK_TRIAGE_JSON_SCHEMA,
        },
      },
      inCloudParams: {
        model: targetCloudModel,
        systemInstruction:
          "You are a concise contract, clinical, and compliance risk triager. The document has privacy placeholders like [PERSON_1], [ORG_1], [AMOUNT_OR_ACCT_1]. Preserve placeholders verbatim and return strict JSON.",
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: QUICK_TRIAGE_CLOUD_SCHEMA,
        },
      },
    });

  const magnitudeLine = buildMagnitudeHints(vault);
  const prompt = [
    "Perform a rapid risk triage of this redacted document. Keep all [PLACEHOLDER] tokens intact.",
    magnitudeLine,
    'Return strict JSON: {"riskLevel":"CRITICAL|HIGH|MODERATE|LOW","riskScore":0-100,"summary":"1-2 sentences","redFlags":["up to 4 short bullet findings"],"recommendedAction":"1 concrete next step"}',
    "",
    "REDACTED DOCUMENT:",
    redactedDocument.slice(0, 4000),
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const {
      output: { response, usedCloudModel },
      leakAudit,
      payloadHash,
    } = await runThroughEgressGuard(prompt, vault, async (verifiedPayload) => {
      let responseObj;
      let usedModel = cloudCandidates[0];
      let lastErr: unknown = null;

      for (const candidateModel of cloudCandidates) {
        usedModel = candidateModel;
        try {
          responseObj = await buildTriageModel(candidateModel).generateContent(verifiedPayload);
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          const emsg = err instanceof Error ? err.message : String(err);
          const transient = /500|503|429|high demand|overloaded|unavailable/i.test(emsg);
          if (!transient || forceOfflineLocal) throw err;
        }
      }

      if (!responseObj) {
        throw lastErr || new Error("No response from Firebase AI Logic");
      }
      return { response: responseObj, usedCloudModel: usedModel };
    });

    const actualSource = mapInferenceSource(response.response.inferenceSource);
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const text = response.response.text();
    const parsed = parseModelJson<Partial<QuickTriageResult>>(text);

    const riskLevel =
      parsed?.riskLevel === "CRITICAL" ||
      parsed?.riskLevel === "HIGH" ||
      parsed?.riskLevel === "MODERATE" ||
      parsed?.riskLevel === "LOW"
        ? parsed.riskLevel
        : "HIGH";

    const triage: QuickTriageResult = {
      riskLevel,
      riskScore:
        typeof parsed?.riskScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.riskScore)))
          : 78,
      summary:
        parsed?.summary?.trim() ||
        text.slice(0, 260) ||
        "Document contains significant liability, compliance, or operational traps.",
      redFlags:
        Array.isArray(parsed?.redFlags) && parsed.redFlags.length > 0
          ? parsed.redFlags.map((f) => String(f)).slice(0, 5)
          : ["Unusual risk clauses detected — run Deep Cloud Audit for line-by-line counter-terms."],
      recommendedAction:
        parsed?.recommendedAction?.trim() ||
        "Review line-by-line revisions and send the tailored reply email.",
      inferenceSource: actualSource,
      latencyMs,
      payloadHash,
    };

    const telemetry: TelemetryEvent = {
      id: makeTelemetryId(),
      timestamp: new Date().toLocaleTimeString(),
      stage: "QUICK_AUDIT",
      label: "Stage 2 · Hybrid Quick Risk Triage",
      requestedMode,
      actualSource,
      latencyMs,
      rawBytesProcessed: leakAudit.outboundBytes,
      cloudBytesSent: actualSource === "IN_CLOUD" ? leakAudit.outboundBytes : 0,
      entitiesShielded: leakAudit.shieldedCount,
      estimatedCloudCostSavedUsd: estimateCloudCostSaved(leakAudit.outboundBytes, actualSource),
      modelLabel:
        actualSource === "ON_DEVICE"
          ? "Chrome Gemini Nano (On-Device)"
          : `${usedCloudModel} (Cloud Fallback)`,
      payloadHash,
      note:
        actualSource === "ON_DEVICE"
          ? "Executed 100% locally on Gemini Nano — 0 cloud tokens spent."
          : `Egress Guard passed (${payloadHash}). Routed redacted text to ${usedCloudModel}.`,
    };

    return { result: triage, telemetry };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(formatHelpfulCloudError("Hybrid Quick Triage", msg, cloudConfigured));
  }
}

/**
 * STAGE 3 — DEEP REDACTED NEGOTIATOR (`InferenceMode.PREFER_IN_CLOUD`)
 * Dispatches strictly through `runThroughEgressGuard()` to Firebase Cloud Gemini for deep
 * clause redlining & reply drafting, automatically falling back to Gemini Nano when offline.
 */
export async function runDeepCloudNegotiator(
  redactedDocument: string,
  vault: VaultEntry[],
  domainHint: string = "general",
  forceOfflineLocal: boolean = false
): Promise<{
  result: DeepAuditResult;
  telemetry: TelemetryEvent;
}> {
  const startedAt = performance.now();
  const magnitudeLine = buildMagnitudeHints(vault);

  const prompt = [
    `Domain context: ${domainHint}.`,
    "Analyze this REDACTED document thoroughly. All sensitive identifiers have been replaced with tokens such as [PERSON_1], [ORG_1], [AMOUNT_OR_ACCT_1], [EMAIL_1], [SECRET_KEY_1].",
    magnitudeLine,
    "CRITICAL INSTRUCTION: Never invent real names. Always keep the exact [TOKEN] placeholders verbatim in your excerpts, suggested rewrites, and negotiation email so the client browser can safely restore them locally.",
    "Return strict JSON with: riskScore (0-100), verdict (short headline), executiveSummary (2-3 sentences), findings (array of 3-5 objects with severity, title, excerpt, whyRisky, suggestedRewrite), negotiationEmailSubject, negotiationEmailBody (professional, firm, ready-to-send email using the exact [TOKEN] placeholders).",
    "",
    "REDACTED DOCUMENT:",
    redactedDocument,
  ]
    .filter(Boolean)
    .join("\n");

  const { ai, cloudConfigured, cloudModel } = getFirebaseAIContext();
  const requestedMode = forceOfflineLocal ? "ONLY_ON_DEVICE" : "PREFER_IN_CLOUD";
  const sdkMode = forceOfflineLocal
    ? InferenceMode.ONLY_ON_DEVICE
    : InferenceMode.PREFER_IN_CLOUD;

  const cloudCandidates = Array.from(new Set([cloudModel, "gemini-3.5-flash-lite"]));

  const buildDeepModel = (targetCloudModel: string) =>
    getGenerativeModel(ai, {
      mode: sdkMode,
      inCloudParams: {
        model: targetCloudModel,
        systemInstruction:
          "You are a senior contract counsel, clinical safety reviewer, and security compliance advisor. You receive strictly anonymized documents containing [TOKEN] placeholders. Preserve every [TOKEN] verbatim so local client re-hydration works cleanly.",
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: DEEP_AUDIT_CLOUD_SCHEMA,
        },
      },
      onDeviceParams: {
        createOptions: ON_DEVICE_BASE_CREATE_OPTIONS,
        promptOptions: {
          responseConstraint: DEEP_AUDIT_JSON_SCHEMA,
        },
      },
    });

  try {
    const {
      output: { response, usedCloudModel },
      leakAudit,
      payloadHash,
    } = await runThroughEgressGuard(prompt, vault, async (verifiedPayload) => {
      let responseObj;
      let usedModel = cloudCandidates[0];
      let lastErr: unknown = null;

      for (const candidateModel of cloudCandidates) {
        usedModel = candidateModel;
        try {
          responseObj = await buildDeepModel(candidateModel).generateContent(verifiedPayload);
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          const emsg = err instanceof Error ? err.message : String(err);
          const transient = /500|503|429|high demand|overloaded|unavailable/i.test(emsg);
          if (!transient || forceOfflineLocal) throw err;
        }
      }

      if (!responseObj) {
        throw lastErr || new Error("No response from Firebase AI Logic");
      }
      return { response: responseObj, usedCloudModel: usedModel };
    });

    const actualSource = mapInferenceSource(response.response.inferenceSource);
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const rawText = response.response.text();
    const parsed = parseModelJson<Partial<DeepAuditResult>>(rawText);

    const normalizedFindings: ClauseFinding[] = Array.isArray(parsed?.findings)
      ? parsed.findings.map((f, idx) => ({
          id: `finding_${idx + 1}`,
          severity:
            f.severity === "critical" ||
            f.severity === "high" ||
            f.severity === "medium" ||
            f.severity === "low"
              ? f.severity
              : "high",
          title: String(f.title || `Risk Finding #${idx + 1}`),
          excerpt: String(f.excerpt || ""),
          whyRisky: String(f.whyRisky || ""),
          suggestedRewrite: String(f.suggestedRewrite || ""),
        }))
      : [
          {
            id: "finding_1",
            severity: "high",
            title: "Document Risk Review",
            excerpt: redactedDocument.slice(0, 140),
            whyRisky: rawText.slice(0, 320),
            suggestedRewrite: "Request balanced mutual terms before signing.",
          },
        ];

    const result: DeepAuditResult = {
      riskScore:
        typeof parsed?.riskScore === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.riskScore)))
          : 85,
      verdict: parsed?.verdict?.trim() || "High-Risk Clauses Detected — Negotiate Before Proceeding",
      executiveSummary:
        parsed?.executiveSummary?.trim() ||
        "Multiple one-sided or high-liability issues were detected inside the redacted document.",
      findings: normalizedFindings,
      negotiationEmailSubject:
        parsed?.negotiationEmailSubject?.trim() ||
        "Requested Revisions & Clarifications Before Execution",
      negotiationEmailBody:
        parsed?.negotiationEmailBody?.trim() ||
        "Hello,\n\nThank you for sharing the document. Before moving forward, we would like to align on several key clauses outlined in our redline summary.\n\nBest regards,",
      inferenceSource: actualSource,
      latencyMs,
      cloudPayloadSent: prompt,
      payloadHash,
      leakAudit,
    };

    const telemetry: TelemetryEvent = {
      id: makeTelemetryId(),
      timestamp: new Date().toLocaleTimeString(),
      stage: "DEEP_NEGOTIATOR",
      label: "Stage 3 · Deep Clause Audit & Reply",
      requestedMode,
      actualSource,
      latencyMs,
      rawBytesProcessed: leakAudit.outboundBytes,
      cloudBytesSent: actualSource === "IN_CLOUD" ? leakAudit.outboundBytes : 0,
      entitiesShielded: leakAudit.shieldedCount,
      estimatedCloudCostSavedUsd: estimateCloudCostSaved(leakAudit.outboundBytes, actualSource),
      modelLabel:
        actualSource === "IN_CLOUD"
          ? `${usedCloudModel} (Firebase Cloud)`
          : "Chrome Gemini Nano (Offline Fallback)",
      payloadHash,
      note:
        actualSource === "IN_CLOUD"
          ? `Egress Guard passed (${payloadHash} · ${leakAudit.shieldedCount} secrets masked). Dispatched anonymized payload to ${usedCloudModel}.`
          : "Cloud unavailable/offline — Firebase AI Logic seamlessly degraded to On-Device Gemini Nano.",
    };

    return { result, telemetry };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(formatHelpfulCloudError("Deep Audit", msg, cloudConfigured));
  }
}

export interface PipelineCallbacks {
  onStatus?: (label: string) => void;
  onStage1?: (out: PrivacyShieldStageOutput) => void;
  onStage2?: (out: { result: QuickTriageResult; telemetry: TelemetryEvent }) => void;
  onStage3?: (out: { result: DeepAuditResult; telemetry: TelemetryEvent }) => void;
}

/**
 * Progressive Split-Brain Orchestrator shared by both the Web PWA and Chrome Side Panel Extension.
 * Streams stage completion callbacks so users see masked entities in <50ms,
 * quick risk score in ~2.5s, and full clause rewrites + reply email right after.
 */
export async function runSplitBrainPipeline(
  rawDocument: string,
  existingVault: VaultEntry[],
  domainHint: string = "general",
  forceOfflineLocal: boolean = false,
  callbacks: PipelineCallbacks = {}
): Promise<{
  stage1: PrivacyShieldStageOutput;
  stage2: { result: QuickTriageResult; telemetry: TelemetryEvent };
  stage3: { result: DeepAuditResult; telemetry: TelemetryEvent };
}> {
  callbacks.onStatus?.("Step 1 of 3 · Hiding private details on your device...");
  const stage1 = await runPrivacyShieldStage(rawDocument, existingVault);
  callbacks.onStage1?.(stage1);

  callbacks.onStatus?.(
    forceOfflineLocal
      ? "Step 2 of 3 · Running offline risk check on Gemini Nano..."
      : "Step 2 of 3 · Checking key red flags on masked text..."
  );
  const stage2 = await runQuickHybridTriage(stage1.redactedText, stage1.vault, forceOfflineLocal);
  callbacks.onStage2?.(stage2);

  callbacks.onStatus?.(
    forceOfflineLocal
      ? "Step 3 of 3 · Drafting revisions locally (offline mode)..."
      : "Step 3 of 3 · Generating clause rewrites & reply email..."
  );
  const stage3 = await runDeepCloudNegotiator(
    stage1.redactedText,
    stage1.vault,
    domainHint,
    forceOfflineLocal
  );
  callbacks.onStage3?.(stage3);

  return { stage1, stage2, stage3 };
}
