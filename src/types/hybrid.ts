export type VaultCategory =
  | "PERSON"
  | "ORG"
  | "EMAIL"
  | "PHONE"
  | "FINANCIAL"
  | "GOV_ID"
  | "SECRET_KEY"
  | "ADDRESS"
  | "MEDICAL_ID"
  | "CUSTOM";

export type DetectionOrigin = "DETERMINISTIC_GUARD" | "ON_DEVICE_NANO" | "USER_MANUAL";

export interface VaultEntry {
  token: string;
  original: string;
  category: VaultCategory;
  origin: DetectionOrigin;
  occurrences: number;
  enabled: boolean;
}

export interface LeakAuditReport {
  passed: boolean;
  leakedEntries: VaultEntry[];
  outboundBytes: number;
  shieldedCount: number;
  auditedAt: string;
}

export type RequestedInferenceMode =
  | "ONLY_ON_DEVICE"
  | "PREFER_ON_DEVICE"
  | "PREFER_IN_CLOUD"
  | "ONLY_IN_CLOUD";

export type ActualInferenceSource = "ON_DEVICE" | "IN_CLOUD" | "LOCAL_FALLBACK";

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  stage: "PRIVACY_SHIELD" | "QUICK_AUDIT" | "DEEP_NEGOTIATOR" | "COUNTER_EMAIL";
  label: string;
  requestedMode: RequestedInferenceMode;
  actualSource: ActualInferenceSource;
  latencyMs: number;
  rawBytesProcessed: number;
  cloudBytesSent: number;
  entitiesShielded: number;
  estimatedCloudCostSavedUsd: number;
  modelLabel: string;
  payloadHash?: string;
  note?: string;
}

export interface QuickTriageResult {
  riskLevel: "CRITICAL" | "HIGH" | "MODERATE" | "LOW";
  riskScore: number;
  summary: string;
  redFlags: string[];
  recommendedAction: string;
  inferenceSource: ActualInferenceSource;
  latencyMs: number;
  payloadHash?: string;
}

export interface ClauseFinding {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  excerpt: string;
  whyRisky: string;
  suggestedRewrite: string;
}

export interface DeepAuditResult {
  riskScore: number;
  verdict: string;
  executiveSummary: string;
  findings: ClauseFinding[];
  negotiationEmailSubject: string;
  negotiationEmailBody: string;
  inferenceSource: ActualInferenceSource;
  latencyMs: number;
  cloudPayloadSent: string;
  payloadHash?: string;
  leakAudit: LeakAuditReport;
}

export interface SampleDocument {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  domain: "legal" | "healthcare" | "finance";
  content: string;
  expectedTraps: string[];
}

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  cloudModel?: string;
  appCheckSiteKey?: string;
}

export interface EnvironmentCapabilities {
  online: boolean;
  isChrome: boolean;
  chromeMajorVersion: number | null;
  promptApiStatus: "available" | "downloadable" | "downloading" | "unavailable" | "unsupported";
  firebaseConfigured: boolean;
  firebaseProjectId: string | null;
  cloudModel: string;
}
