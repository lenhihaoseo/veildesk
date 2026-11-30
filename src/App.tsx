import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { DocumentPane, type DocumentTab } from "./components/DocumentPane";
import { ExtensionModal } from "./components/ExtensionModal";
import { FirebaseConfigModal } from "./components/FirebaseConfigModal";
import { HeaderBar } from "./components/HeaderBar";
import { HomeScreen } from "./components/HomeScreen";
import { ReviewPane } from "./components/ReviewPane";
import { SAMPLE_DOCUMENTS } from "./data/sampleDocuments";
import {
  buildVaultEntries,
  detectEnvironmentCapabilities,
  fallbackHeuristicEntities,
  parseDocumentFileLocally,
  redactText,
  runSplitBrainPipeline,
  scanDeterministicEntities,
  SUPPORTED_FILE_ACCEPT,
  verifyZeroLeak,
  warmupOnDeviceModel,
} from "./core";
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
  const [view, setView] = useState<"home" | "workspace">("home");
  const [selectedDocId, setSelectedDocId] = useState<string>(SAMPLE_DOCUMENTS[0].id);
  const [docTitle, setDocTitle] = useState<string>(SAMPLE_DOCUMENTS[0].title);
  const [sourceMethod, setSourceMethod] = useState<string | null>(null);
  const [parsingStatus, setParsingStatus] = useState<string | null>(null);
  const [rawDocument, setRawDocument] = useState<string>(SAMPLE_DOCUMENTS[0].content);
  const [domainHint, setDomainHint] = useState<SampleDocument["domain"]>(
    SAMPLE_DOCUMENTS[0].domain
  );
  const [docTab, setDocTab] = useState<DocumentTab>("masked");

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
  const [extensionOpen, setExtensionOpen] = useState(false);
  const [nanoWarmupProgress, setNanoWarmupProgress] = useState<number | null>(null);
  const [nanoWarmupStatus, setNanoWarmupStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const runIdRef = useRef(0);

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

  const pushTelemetry = (evt: TelemetryEvent) => {
    setTelemetry((prev) => [evt, ...prev].slice(0, 30));
  };

  const executeReview = useCallback(
    async (
      targetText: string,
      targetVault: VaultEntry[],
      targetDomain: SampleDocument["domain"]
    ) => {
      const myRunId = ++runIdRef.current;
      const effectiveOffline = forceOfflineLocal || !env.online;
      setErrorBanner(null);
      setQuickTriage(null);
      setDeepAudit(null);
      setDocTab("masked");

      try {
        await runSplitBrainPipeline(targetText, targetVault, targetDomain, effectiveOffline, {
          onStatus: (label) => {
            if (runIdRef.current === myRunId) setActiveStage(label);
          },
          onStage1: (s1) => {
            if (runIdRef.current !== myRunId) return;
            setVault(s1.vault);
            pushTelemetry(s1.telemetry);
          },
          onStage2: (s2) => {
            if (runIdRef.current !== myRunId) return;
            setQuickTriage(s2.result);
            pushTelemetry(s2.telemetry);
          },
          onStage3: (s3) => {
            if (runIdRef.current !== myRunId) return;
            setDeepAudit(s3.result);
            pushTelemetry(s3.telemetry);
          },
        });
      } catch (err) {
        if (runIdRef.current === myRunId) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (runIdRef.current === myRunId) {
          setActiveStage(null);
        }
      }
    },
    [env.online, forceOfflineLocal]
  );

  const launchSampleReview = (sample: SampleDocument) => {
    const initialVault = createInitialVault(sample.content);
    setSelectedDocId(sample.id);
    setDocTitle(sample.title);
    setSourceMethod(null);
    setParsingStatus(null);
    setRawDocument(sample.content);
    setDomainHint(sample.domain);
    setVault(initialVault);
    setView("workspace");
    void executeReview(sample.content, initialVault, sample.domain);
  };

  const launchCustomTextReview = (text: string) => {
    const initialVault = createInitialVault(text);
    const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() || "Pasted Document";
    setSelectedDocId("custom");
    setDocTitle(firstLine.slice(0, 64));
    setSourceMethod("Pasted Text");
    setRawDocument(text);
    setDomainHint("legal");
    setVault(initialVault);
    setView("workspace");
    void executeReview(text, initialVault, "legal");
  };

  const processLocalFile = async (file: File, autoAnalyze: boolean = true) => {
    setErrorBanner(null);
    setParsingStatus(`Reading ${file.name} locally on your device...`);
    try {
      const parsed = await parseDocumentFileLocally(file, (msg) => setParsingStatus(msg));
      const nextDomain: SampleDocument["domain"] =
        parsed.formatLabel === "Excel" || parsed.formatLabel === "CSV" ? "finance" : "legal";
      const initialVault = createInitialVault(parsed.text);

      setDocTitle(file.name);
      setSourceMethod(parsed.methodLabel);
      setSelectedDocId("custom");
      setDomainHint(nextDomain);
      setRawDocument(parsed.text);
      setVault(initialVault);
      setQuickTriage(null);
      setDeepAudit(null);
      setView("workspace");
      setDocTab("masked");
      setParsingStatus(null);

      if (parsed.truncated) {
        setErrorBanner(
          `Loaded ${file.name} locally (${parsed.methodLabel}). Long file trimmed to 18,000 characters for fast review.`
        );
      }

      if (autoAnalyze) {
        void executeReview(parsed.text, initialVault, nextDomain);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
      setParsingStatus(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processLocalFile(file, true);
    e.target.value = "";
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

  const handleGoHome = () => {
    runIdRef.current += 1;
    setActiveStage(null);
    setErrorBanner(null);
    setView("home");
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
        view={view}
        onGoHome={handleGoHome}
        samples={SAMPLE_DOCUMENTS}
        selectedDocId={selectedDocId}
        onSelectSample={launchSampleReview}
        onTriggerUpload={() => fileInputRef.current?.click()}
        env={env}
        forceOfflineLocal={forceOfflineLocal}
        onToggleForceOffline={() => setForceOfflineLocal((v) => !v)}
        onOpenExtension={() => setExtensionOpen(true)}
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
              Engine Settings
            </button>
          </div>
        </div>
      )}

      {view === "home" ? (
        <HomeScreen
          samples={SAMPLE_DOCUMENTS}
          parsingStatus={parsingStatus}
          onStartWithText={launchCustomTextReview}
          onStartWithFile={(f) => void processLocalFile(f, true)}
          onStartWithSample={launchSampleReview}
          onTriggerUpload={() => fileInputRef.current?.click()}
        />
      ) : (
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
              payloadHash={deepAudit?.payloadHash ?? quickTriage?.payloadHash ?? null}
              hasResults={Boolean(quickTriage || deepAudit)}
              activeTab={docTab}
              onTabChange={setDocTab}
              onChangeDocument={handleDocumentChange}
              onDropFile={(f) => void processLocalFile(f, true)}
              onTriggerUpload={() => fileInputRef.current?.click()}
              onToggleEntry={handleToggleVaultEntry}
              onAddCustomSecret={handleAddCustomSecret}
              onRunFullPipeline={() => void executeReview(rawDocument, vault, domainHint)}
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
              onRunFullPipeline={() => void executeReview(rawDocument, vault, domainHint)}
              onOpenWireProof={() => setDocTab("wire")}
            />
          </div>
        </main>
      )}

      <footer className="border-t border-[#e5e4df] px-4 py-2.5 text-center text-[11px] text-[#8a8882]">
        VeilDesk &middot; Powered by Firebase AI Logic Hybrid Inference (On-Device Gemini Nano +
        Gemini Cloud) &middot; Web PWA &amp; Chrome Extension &middot; Apache-2.0
      </footer>

      <ExtensionModal isOpen={extensionOpen} onClose={() => setExtensionOpen(false)} />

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
