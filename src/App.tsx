import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Cloud,
  Cpu,
  FileText,
  Lock,
  Play,
  Shield,
  Upload,
  Zap,
} from "lucide-react";
import { AnalysisPanel } from "./components/AnalysisPanel";
import { FirebaseConfigModal } from "./components/FirebaseConfigModal";
import { HeaderBar } from "./components/HeaderBar";
import { TelemetryStrip } from "./components/TelemetryStrip";
import { VaultPanel } from "./components/VaultPanel";
import { SAMPLE_DOCUMENTS } from "./data/sampleDocuments";
import { detectEnvironmentCapabilities } from "./lib/firebaseConfig";
import {
  runDeepCloudNegotiator,
  runPrivacyShieldStage,
  runQuickHybridTriage,
  warmupOnDeviceModel,
} from "./lib/hybridEngine";
import {
  buildVaultEntries,
  fallbackHeuristicEntities,
  redactText,
  scanDeterministicEntities,
  verifyZeroLeak,
} from "./lib/privacyVault";
import type {
  DeepAuditResult,
  EnvironmentCapabilities,
  QuickTriageResult,
  SampleDocument,
  TelemetryEvent,
  VaultCategory,
  VaultEntry,
} from "./types/hybrid";

function createInitialVault(text: string): VaultEntry[] {
  return buildVaultEntries(text, [
    ...scanDeterministicEntities(text),
    ...fallbackHeuristicEntities(text),
  ]);
}

export default function App() {
  const [selectedDocId, setSelectedDocId] = useState<string>(SAMPLE_DOCUMENTS[0].id);
  const [rawDocument, setRawDocument] = useState<string>(SAMPLE_DOCUMENTS[0].content);
  const [domainHint, setDomainHint] = useState<SampleDocument["domain"]>(
    SAMPLE_DOCUMENTS[0].domain
  );
  const [vault, setVault] = useState<VaultEntry[]>(() =>
    createInitialVault(SAMPLE_DOCUMENTS[0].content)
  );
  const [quickTriage, setQuickTriage] = useState<QuickTriageResult | null>(null);
  const [deepAudit, setDeepAudit] = useState<DeepAuditResult | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryEvent[]>([]);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [forceOfflineLocal, setForceOfflineLocal] = useState(false);
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false);
  const [nanoWarmupProgress, setNanoWarmupProgress] = useState<number | null>(null);
  const [nanoWarmupStatus, setNanoWarmupStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [env, setEnv] = useState<EnvironmentCapabilities>({
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
    isChrome: true,
    chromeMajorVersion: null,
    promptApiStatus: "unsupported",
    firebaseConfigured: false,
    firebaseProjectId: null,
    cloudModel: "gemini-3.5-flash-lite",
  });

  const refreshEnv = useCallback(async () => {
    const caps = await detectEnvironmentCapabilities();
    setEnv(caps);
  }, []);

  useEffect(() => {
    void refreshEnv();
    const onNetChange = () => void refreshEnv();
    window.addEventListener("online", onNetChange);
    window.addEventListener("offline", onNetChange);
    return () => {
      window.removeEventListener("online", onNetChange);
      window.removeEventListener("offline", onNetChange);
    };
  }, [refreshEnv]);

  const redactedText = useMemo(
    () => redactText(rawDocument, vault),
    [rawDocument, vault]
  );

  const leakAudit = useMemo(
    () => verifyZeroLeak(redactedText, vault),
    [redactedText, vault]
  );

  const handleSelectSample = (sample: SampleDocument) => {
    setSelectedDocId(sample.id);
    setRawDocument(sample.content);
    setDomainHint(sample.domain);
    setVault(createInitialVault(sample.content));
    setQuickTriage(null);
    setDeepAudit(null);
    setErrorBanner(null);
  };

  const handleDocumentChange = (nextText: string) => {
    setSelectedDocId("custom");
    setRawDocument(nextText);
    setVault((prev) =>
      buildVaultEntries(
        nextText,
        [...scanDeterministicEntities(nextText), ...fallbackHeuristicEntities(nextText)],
        prev.filter((e) => e.origin === "USER_MANUAL" || e.origin === "ON_DEVICE_NANO")
      )
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (content.trim()) {
        handleDocumentChange(content.slice(0, 15000));
        setQuickTriage(null);
        setDeepAudit(null);
        setErrorBanner(null);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleToggleVaultEntry = (token: string) => {
    setVault((prev) =>
      prev.map((entry) =>
        entry.token === token ? { ...entry, enabled: !entry.enabled } : entry
      )
    );
  };

  const handleAddCustomSecret = (secret: string, category: VaultCategory) => {
    setVault((prev) =>
      buildVaultEntries(
        rawDocument,
        [{ original: secret, category, origin: "USER_MANUAL" }],
        prev
      )
    );
  };

  const handleWarmupNano = async () => {
    setNanoWarmupProgress(0.02);
    setNanoWarmupStatus("Initializing Chrome Gemini Nano via Firebase AI Logic initializeDeviceModel()...");
    const res = await warmupOnDeviceModel((p) => {
      setNanoWarmupProgress(p);
      setNanoWarmupStatus(`Downloading Chrome Gemini Nano on-device model: ${Math.round(p * 100)}%`);
    });
    setNanoWarmupProgress(res.ready ? 1 : null);
    setNanoWarmupStatus(res.message);
    await refreshEnv();
  };

  const pushTelemetry = (evt: TelemetryEvent) => {
    setTelemetry((prev) => [evt, ...prev].slice(0, 30));
  };

  const handleStage1Shield = async (): Promise<{
    nextVault: VaultEntry[];
    nextRedacted: string;
  } | null> => {
    setErrorBanner(null);
    setActiveStage("Stage 1: Running ONLY_ON_DEVICE Gemini Nano Privacy Firewall (0 cloud bytes)...");
    try {
      const res = await runPrivacyShieldStage(rawDocument, vault);
      setVault(res.vault);
      pushTelemetry(res.telemetry);
      return { nextVault: res.vault, nextRedacted: res.redactedText };
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setActiveStage(null);
    }
  };

  const handleStage2Triage = async (
    overrideRedacted?: string,
    overrideVault?: VaultEntry[]
  ): Promise<boolean> => {
    setErrorBanner(null);
    const effectiveOffline = forceOfflineLocal || !env.online;
    setActiveStage(
      effectiveOffline
        ? "Stage 2: Running Offline Local Triage (ONLY_ON_DEVICE Gemini Nano)..."
        : "Stage 2: Running Hybrid Quick Triage (PREFER_ON_DEVICE → Cloud Fallback)..."
    );
    try {
      const res = await runQuickHybridTriage(
        overrideRedacted ?? redactedText,
        overrideVault ?? vault,
        effectiveOffline
      );
      setQuickTriage(res.result);
      pushTelemetry(res.telemetry);
      return true;
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setActiveStage(null);
    }
  };

  const handleStage3DeepAudit = async (
    overrideRedacted?: string,
    overrideVault?: VaultEntry[]
  ): Promise<boolean> => {
    setErrorBanner(null);
    const effectiveOffline = forceOfflineLocal || !env.online;
    setActiveStage(
      effectiveOffline
        ? "Stage 3: Offline Mode — Graceful On-Device Redline Fallback (Gemini Nano)..."
        : "Stage 3: Zero-Leak Pre-Flight Audit → Escalating Redacted Text to Gemini Cloud (PREFER_IN_CLOUD)..."
    );
    try {
      const res = await runDeepCloudNegotiator(
        overrideRedacted ?? redactedText,
        overrideVault ?? vault,
        domainHint,
        effectiveOffline
      );
      setDeepAudit(res.result);
      pushTelemetry(res.telemetry);
      return true;
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setActiveStage(null);
    }
  };

  const handleRunFullPipeline = async () => {
    const s1 = await handleStage1Shield();
    if (!s1) return;
    const s2Ok = await handleStage2Triage(s1.nextRedacted, s1.nextVault);
    if (!s2Ok) return;
    await handleStage3DeepAudit(s1.nextRedacted, s1.nextVault);
  };

  const activeVaultCount = vault.filter((v) => v.enabled).length;

  return (
    <div className="veil-grid-bg flex min-h-screen flex-col">
      <HeaderBar
        env={env}
        forceOfflineLocal={forceOfflineLocal}
        onToggleForceOffline={() => setForceOfflineLocal((v) => !v)}
        nanoWarmupProgress={nanoWarmupProgress}
        nanoWarmupStatus={nanoWarmupStatus}
        onWarmupNano={handleWarmupNano}
        onOpenFirebaseModal={() => setFirebaseModalOpen(true)}
      />

      <TelemetryStrip events={telemetry} activeVaultCount={activeVaultCount} />

      {/* Error / Actionable Notice Banner */}
      {errorBanner && (
        <div className="mx-auto mt-3 w-full max-w-[1600px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorBanner}</span>
            </div>
            {!env.firebaseConfigured && (
              <button
                type="button"
                onClick={() => setFirebaseModalOpen(true)}
                className="rounded-lg bg-sky-500 px-3 py-1 font-semibold text-slate-950 hover:bg-sky-400"
              >
                Connect Firebase Config
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main 3-Column Split-Brain Workbench */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 px-4 py-3 sm:px-6 lg:grid-cols-12">
        {/* LEFT COLUMN (4 cols): Sensitive Local Source Document + Pipeline Controls */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl lg:col-span-4 lg:max-h-[700px]">
          <div className="border-b border-slate-800/80 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-300" />
                <h2 className="text-sm font-semibold text-white">
                  1. Raw Confidential Document
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                <Lock className="h-3 w-3 text-emerald-400" />
                Stays in Browser RAM
              </span>
            </div>

            {/* 1-Click Judge Scenarios */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {SAMPLE_DOCUMENTS.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectSample(doc)}
                  className={`rounded-xl border px-2 py-1.5 text-left transition ${
                    selectedDocId === doc.id
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                    {doc.badge}
                  </div>
                  <div className="truncate text-[11px] font-medium text-white">
                    {doc.title.split(" ").slice(0, 3).join(" ")}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col p-3.5">
            {/* Primary 1-Click Full Split-Brain CTA (ALWAYS visible above the fold on any laptop!) */}
            <button
              type="button"
              disabled={Boolean(activeStage) || !rawDocument.trim()}
              onClick={handleRunFullPipeline}
              className="mb-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-950/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              Run Full Split-Brain Pipeline (Nano &rarr; Hybrid &rarr; Cloud)
            </button>

            {/* Individual Stage Controls (for step-by-step inspection & offline demos) */}
            <div className="mb-3 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={Boolean(activeStage) || !rawDocument.trim()}
                onClick={() => void handleStage1Shield()}
                className="inline-flex flex-col items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <Shield className="mb-0.5 h-3.5 w-3.5 text-emerald-400" />
                <span>1. Shield PII</span>
                <span className="font-mono text-[9px] text-emerald-300/80">ONLY_ON_DEVICE</span>
              </button>

              <button
                type="button"
                disabled={Boolean(activeStage) || !rawDocument.trim()}
                onClick={() => void handleStage2Triage()}
                className="inline-flex flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
              >
                <Zap className="mb-0.5 h-3.5 w-3.5 text-amber-400" />
                <span>2. Quick Audit</span>
                <span className="font-mono text-[9px] text-amber-300/80">PREFER_ON_DEVICE</span>
              </button>

              <button
                type="button"
                disabled={Boolean(activeStage) || !rawDocument.trim()}
                onClick={() => void handleStage3DeepAudit()}
                className="inline-flex flex-col items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 px-2 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
              >
                <Cloud className="mb-0.5 h-3.5 w-3.5 text-sky-400" />
                <span>3. Deep Redline</span>
                <span className="font-mono text-[9px] text-sky-300/80">PREFER_IN_CLOUD</span>
              </button>
            </div>

            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Editable confidential text (never leaves browser raw)</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
              >
                <Upload className="h-3 w-3" />
                Load .txt/.md
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.json,.log"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            <textarea
              value={rawDocument}
              onChange={(e) => handleDocumentChange(e.target.value)}
              spellCheck={false}
              className="min-h-[260px] flex-1 resize-none rounded-xl border border-slate-800 bg-slate-950/90 p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
        </section>

        {/* MIDDLE COLUMN (4 cols): On-Device Privacy Vault & Cloud Payload Wire Proof */}
        <section className="lg:col-span-4 lg:max-h-[700px]">
          <VaultPanel
            vault={vault}
            redactedText={redactedText}
            leakAudit={leakAudit}
            lastCloudPayload={deepAudit?.cloudPayloadSent ?? null}
            onToggleEntry={handleToggleVaultEntry}
            onAddCustomSecret={handleAddCustomSecret}
          />
        </section>

        {/* RIGHT COLUMN (4 cols): Hybrid AI Analysis, Redlines & Re-hydrated Counter-Email */}
        <section className="lg:col-span-4 lg:max-h-[700px]">
          <AnalysisPanel
            vault={vault}
            quickTriage={quickTriage}
            deepAudit={deepAudit}
            activeStage={activeStage}
            onRunFullPipeline={() => void handleRunFullPipeline()}
          />
        </section>
      </main>

      {/* Compact Architecture Footer */}
      <footer className="border-t border-slate-800/70 bg-slate-950/70 px-4 py-2.5 text-center text-[11px] text-slate-500">
        <span className="inline-flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 text-emerald-400/90">
            <Cpu className="h-3 w-3" /> Stage 1: ONLY_ON_DEVICE (Zero-Leak Shield)
          </span>
          <span>&bull;</span>
          <span className="inline-flex items-center gap-1 text-amber-300/90">
            <Zap className="h-3 w-3" /> Stage 2: PREFER_ON_DEVICE (Offline Triage)
          </span>
          <span>&bull;</span>
          <span className="inline-flex items-center gap-1 text-sky-400/90">
            <Cloud className="h-3 w-3" /> Stage 3: PREFER_IN_CLOUD (Redacted Frontier Redlines)
          </span>
          <span>&bull;</span>
          <span>Apache-2.0 &middot; Built for #BuildHybridAI 2026</span>
        </span>
      </footer>

      <FirebaseConfigModal
        isOpen={firebaseModalOpen}
        onClose={() => setFirebaseModalOpen(false)}
        onSaved={() => {
          setErrorBanner(null);
          void refreshEnv();
        }}
      />
    </div>
  );
}
