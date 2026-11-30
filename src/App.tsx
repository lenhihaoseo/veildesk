import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { DocumentPane, type DocumentTab } from "./components/DocumentPane";
import { FirebaseConfigModal } from "./components/FirebaseConfigModal";
import { HeaderBar } from "./components/HeaderBar";
import { ReviewPane } from "./components/ReviewPane";
import { SAMPLE_DOCUMENTS } from "./data/sampleDocuments";
import {
  parseDocumentFileLocally,
  SUPPORTED_FILE_ACCEPT,
} from "./lib/documentParser";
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
  const [docTitle, setDocTitle] = useState<string>(SAMPLE_DOCUMENTS[0].title);
  const [sourceMethod, setSourceMethod] = useState<string | null>(null);
  const [parsingStatus, setParsingStatus] = useState<string | null>(null);
  const [rawDocument, setRawDocument] = useState<string>(SAMPLE_DOCUMENTS[0].content);
  const [domainHint, setDomainHint] = useState<SampleDocument["domain"]>(
    SAMPLE_DOCUMENTS[0].domain
  );
  const [docTab, setDocTab] = useState<DocumentTab>("original");

  const [vault, setVault] = useState<VaultEntry[]>(() =>
    createInitialVault(SAMPLE_DOCUMENTS[0].content)
  );
  const [quickTriage, setQuickTriage] = useState<QuickTriageResult | null>(null);
  const [deepAudit, setDeepAudit] = useState<DeepAuditResult | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryEvent[]>([]);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [forceOfflineLocal, setForceOfflineLocal] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
    setDocTitle(sample.title);
    setSourceMethod(null);
    setParsingStatus(null);
    setRawDocument(sample.content);
    setDomainHint(sample.domain);
    setVault(createInitialVault(sample.content));
    setQuickTriage(null);
    setDeepAudit(null);
    setErrorBanner(null);
    setDocTab("original");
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

  const processLocalFile = async (file: File) => {
    setErrorBanner(null);
    setParsingStatus(`Reading ${file.name} locally in browser...`);
    try {
      const parsed = await parseDocumentFileLocally(file, (msg) => setParsingStatus(msg));
      setDocTitle(file.name);
      setSourceMethod(parsed.methodLabel);
      setSelectedDocId("custom");
      setDomainHint(
        parsed.formatLabel === "Excel" || parsed.formatLabel === "CSV" ? "finance" : "legal"
      );
      setRawDocument(parsed.text);
      setVault(createInitialVault(parsed.text));
      setQuickTriage(null);
      setDeepAudit(null);
      setDocTab("original");
      if (parsed.truncated) {
        setErrorBanner(
          `Loaded ${file.name} locally (${parsed.methodLabel}). Long file trimmed to 18,000 characters for fast analysis.`
        );
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setParsingStatus(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processLocalFile(file);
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
    setNanoWarmupStatus("Initializing Chrome Gemini Nano on-device model...");
    const res = await warmupOnDeviceModel((p) => {
      setNanoWarmupProgress(p);
      setNanoWarmupStatus(`Downloading Chrome Gemini Nano: ${Math.round(p * 100)}%`);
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
    setActiveStage("Step 1 of 3 · Masking sensitive details locally on your device...");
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
        ? "Step 2 of 3 · Running offline local risk triage (Gemini Nano)..."
        : "Step 2 of 3 · Running hybrid risk triage on redacted text..."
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
        ? "Step 3 of 3 · Offline fallback: drafting redlines locally..."
        : "Step 3 of 3 · Sending anonymized tokens to Firebase Cloud for clause redlines & reply email..."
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
    setDocTab("masked");
    const s2Ok = await handleStage2Triage(s1.nextRedacted, s1.nextVault);
    if (!s2Ok) return;
    await handleStage3DeepAudit(s1.nextRedacted, s1.nextVault);
  };

  const handleRunQuickOnly = async () => {
    const s1 = await handleStage1Shield();
    if (!s1) return;
    setDocTab("masked");
    await handleStage2Triage(s1.nextRedacted, s1.nextVault);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f6f3] text-[#141413]">
      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_FILE_ACCEPT}
        onChange={handleFileUpload}
        className="hidden"
      />

      <HeaderBar
        samples={SAMPLE_DOCUMENTS}
        selectedDocId={selectedDocId}
        onSelectSample={handleSelectSample}
        onTriggerUpload={() => fileInputRef.current?.click()}
        env={env}
        forceOfflineLocal={forceOfflineLocal}
        onToggleForceOffline={() => setForceOfflineLocal((v) => !v)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {errorBanner && (
        <div className="mx-auto mt-4 w-full max-w-[1440px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-2.5 text-xs text-[#991b1b]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-md bg-[#991b1b] px-2.5 py-1 font-medium text-white hover:bg-[#7f1d1d]"
            >
              Open Engine Settings
            </button>
          </div>
        </div>
      )}

      {/* Calm 2-Pane Document Studio */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col lg:col-span-6 lg:h-[calc(100vh-116px)] lg:min-h-[620px]">
          <DocumentPane
            title={docTitle}
            sourceMethod={sourceMethod}
            parsingStatus={parsingStatus}
            rawDocument={rawDocument}
            redactedText={redactedText}
            vault={vault}
            leakAudit={leakAudit}
            lastCloudPayload={deepAudit?.cloudPayloadSent ?? null}
            activeTab={docTab}
            onTabChange={setDocTab}
            onChangeDocument={handleDocumentChange}
            onDropFile={(f) => void processLocalFile(f)}
            onTriggerUpload={() => fileInputRef.current?.click()}
            onToggleEntry={handleToggleVaultEntry}
            onAddCustomSecret={handleAddCustomSecret}
            onRunFullPipeline={() => void handleRunFullPipeline()}
            busy={Boolean(activeStage)}
          />
        </div>

        <div className="flex flex-col lg:col-span-6 lg:h-[calc(100vh-116px)] lg:min-h-[620px]">
          <ReviewPane
            vault={vault}
            quickTriage={quickTriage}
            deepAudit={deepAudit}
            telemetry={telemetry}
            activeStage={activeStage}
            onRunFullPipeline={() => void handleRunFullPipeline()}
            onRunQuickOnly={() => void handleRunQuickOnly()}
            onOpenWireProof={() => setDocTab("wire")}
          />
        </div>
      </main>

      <footer className="border-t border-[#e5e4df] px-4 py-2.5 text-center text-[11px] text-[#8a8882]">
        VeilDesk &middot; Powered by Firebase AI Logic Hybrid Inference (Chrome Gemini Nano + Gemini
        Cloud) &middot; Apache-2.0
      </footer>

      <FirebaseConfigModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          setErrorBanner(null);
          void refreshEnv();
        }}
        env={env}
        nanoWarmupProgress={nanoWarmupProgress}
        nanoWarmupStatus={nanoWarmupStatus}
        onWarmupNano={handleWarmupNano}
      />
    </div>
  );
}
