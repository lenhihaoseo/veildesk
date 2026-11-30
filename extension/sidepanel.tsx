import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  ScanText,
  Shield,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
} from "lucide-react";
import "./sidepanel.css";
import { FirebaseConfigModal } from "../src/components/FirebaseConfigModal";
import { SAMPLE_DOCUMENTS } from "../src/data/sampleDocuments";
import {
  buildVaultEntries,
  fallbackHeuristicEntities,
  redactText,
  rehydrateText,
  scanDeterministicEntities,
} from "../src/core/privacyVault";
import { verifyZeroLeak } from "../src/core/egressGuard";
import {
  runSplitBrainPipeline,
  warmupOnDeviceModel,
} from "../src/core/hybridEngine";
import { detectEnvironmentCapabilities } from "../src/lib/firebaseConfig";
import type {
  DeepAuditResult,
  EnvironmentCapabilities,
  QuickTriageResult,
  TelemetryEvent,
  VaultEntry,
} from "../src/types/hybrid";

function createInitialVault(text: string): VaultEntry[] {
  return buildVaultEntries(text, [
    ...scanDeterministicEntities(text),
    ...fallbackHeuristicEntities(text),
  ]);
}

function SidePanelApp() {
  const [sourceLabel, setSourceLabel] = useState("Ready to scan active tab or pasted text");
  const [rawText, setRawText] = useState("");
  const [vault, setVault] = useState<VaultEntry[]>([]);
  const [quickTriage, setQuickTriage] = useState<QuickTriageResult | null>(null);
  const [deepAudit, setDeepAudit] = useState<DeepAuditResult | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryEvent[]>([]);
  const [activeTab, setActiveTab] = useState<"risks" | "reply" | "masked" | "audit">("risks");
  const [showRealNames, setShowRealNames] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  const [forceOffline, setForceOffline] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nanoProgress, setNanoProgress] = useState<number | null>(null);
  const [nanoStatus, setNanoStatus] = useState<string | null>(null);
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
  }, [refreshEnv]);

  const redactedText = useMemo(() => redactText(rawText, vault), [rawText, vault]);
  const leakAudit = useMemo(() => verifyZeroLeak(redactedText, vault), [redactedText, vault]);
  const activeCount = vault.filter((v) => v.enabled).length;

  const renderText = (txt: string) => (showRealNames ? rehydrateText(txt, vault) : txt);

  const runReview = useCallback(
    async (text: string, initialVault: VaultEntry[]) => {
      if (!text.trim()) return;
      const myRun = ++runIdRef.current;
      const effectiveOffline = forceOffline || !env.online;
      setError(null);
      setQuickTriage(null);
      setDeepAudit(null);

      try {
        await runSplitBrainPipeline(text, initialVault, "legal", effectiveOffline, {
          onStatus: (label) => {
            if (runIdRef.current === myRun) setStatus(label);
          },
          onStage1: (s1) => {
            if (runIdRef.current !== myRun) return;
            setVault(s1.vault);
            setTelemetry((prev) => [s1.telemetry, ...prev].slice(0, 20));
          },
          onStage2: (s2) => {
            if (runIdRef.current !== myRun) return;
            setQuickTriage(s2.result);
            setTelemetry((prev) => [s2.telemetry, ...prev].slice(0, 20));
          },
          onStage3: (s3) => {
            if (runIdRef.current !== myRun) return;
            setDeepAudit(s3.result);
            setTelemetry((prev) => [s3.telemetry, ...prev].slice(0, 20));
          },
        });
      } catch (err) {
        if (runIdRef.current === myRun) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (runIdRef.current === myRun) {
          setStatus(null);
        }
      }
    },
    [env.online, forceOffline]
  );

  const handleScanActiveTab = async () => {
    setError(null);
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.scripting) {
      setError("Active-tab capture requires running inside Chrome Extension Side Panel.");
      return;
    }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        setError("No active browser tab found to scan.");
        return;
      }
      if (tab.url && /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
        setError(
          "Chrome blocks reading internal browser tabs. Open any email, contract, or webpage—or click Try Example."
        );
        return;
      }

      const injected = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const sel = window.getSelection()?.toString().trim();
          if (sel && sel.length > 20) {
            return { text: sel.slice(0, 12000), fromSelection: true };
          }
          const bodyText = (document.body?.innerText || "").trim();
          return { text: bodyText.slice(0, 12000), fromSelection: false };
        },
      });

      const payload = injected?.[0]?.result;
      if (!payload?.text) {
        setError("No readable text found on this tab. Highlight a clause or paste text below.");
        return;
      }

      const nextVault = createInitialVault(payload.text);
      setSourceLabel(
        `${payload.fromSelection ? "Selected text" : "Page text"} · ${tab.title?.slice(0, 32) || "Active tab"}`
      );
      setRawText(payload.text);
      setVault(nextVault);
      setActiveTab("risks");
      void runReview(payload.text, nextVault);
    } catch (err) {
      setError(
        `Could not read active tab (${err instanceof Error ? err.message : String(err)}). Paste text directly below or try an example.`
      );
    }
  };

  const handleLoadExample = () => {
    const sample = SAMPLE_DOCUMENTS[0];
    const nextVault = createInitialVault(sample.content);
    setSourceLabel("Example · Freelance NDA ($48.5k)");
    setRawText(sample.content);
    setVault(nextVault);
    setActiveTab("masked");
    setError(null);
    void runReview(sample.content, nextVault);
  };

  const handleTextChange = (next: string) => {
    setRawText(next);
    setVault(createInitialVault(next));
  };

  const handleToggleEntry = (token: string) => {
    setVault((prev) =>
      prev.map((e) => (e.token === token ? { ...e, enabled: !e.enabled } : e))
    );
  };

  const handleCopyReply = async () => {
    if (!deepAudit) return;
    const text = `Subject: ${renderText(deepAudit.negotiationEmailSubject)}\n\n${renderText(
      deepAudit.negotiationEmailBody
    )}`;
    await navigator.clipboard.writeText(text);
    setCopiedReply(true);
    setTimeout(() => setCopiedReply(false), 1800);
  };

  const handleWarmupNano = async () => {
    setNanoProgress(0.02);
    setNanoStatus("Warming up Chrome Gemini Nano...");
    const res = await warmupOnDeviceModel((p) => {
      setNanoProgress(p);
      setNanoStatus(`Downloading Gemini Nano: ${Math.round(p * 100)}%`);
    });
    setNanoProgress(res.ready ? 1 : null);
    setNanoStatus(res.message);
    await refreshEnv();
  };

  const renderHighlighted = (text: string) =>
    text.split(/(\[[A-Z0-9_]+_\d+\])/g).map((part, idx) =>
      /^\[[A-Z0-9_]+_\d+\]$/.test(part) ? (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded bg-[#ecfdf5] px-1 py-0.5 font-mono text-[10px] font-medium text-[#166534] ring-1 ring-inset ring-[#bbf7d0]"
        >
          {part}
        </span>
      ) : (
        <span key={idx}>{part}</span>
      )
    );

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f6f3] text-[#141413]">
      {/* Compact Side Panel Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#e5e4df] bg-[#f7f6f3]/95 px-3.5 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#141413] text-white">
            <Shield className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="text-xs font-semibold leading-tight text-[#141413]">VeilDesk</div>
            <div className="text-[10px] leading-tight text-[#6f6e69]">Chrome Side Panel</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setForceOffline((v) => !v)}
            title="Toggle Offline Local-Only Mode"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
              forceOffline
                ? "border-[#f59e0b]/40 bg-[#fef3c7] text-[#92400e]"
                : "border-[#e5e4df] bg-white text-[#5c5b57]"
            }`}
          >
            {forceOffline ? (
              <>
                <WifiOff className="h-3 w-3" /> Offline
              </>
            ) : (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" /> Hybrid
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Engine Settings"
            className="rounded-md border border-[#e5e4df] bg-white p-1.5 text-[#5c5b57] hover:text-[#141413]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-3 p-3.5">
        {/* 1-Click Capture Actions */}
        <div className="rounded-xl border border-[#e5e4df] bg-white p-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(status)}
              onClick={() => void handleScanActiveTab()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#2c2b29] disabled:opacity-50"
            >
              <ScanText className="h-3.5 w-3.5" />
              Scan Selection / Tab
            </button>
            <button
              type="button"
              disabled={Boolean(status)}
              onClick={handleLoadExample}
              className="inline-flex items-center gap-1 rounded-lg border border-[#dcdad4] bg-[#faf9f6] px-2.5 py-2 text-xs font-medium text-[#141413] hover:bg-[#f2f1ed] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#166534]" />
              Example
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => handleTextChange(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder="Highlight text in Gmail / Google Docs / Upwork and click Scan, or paste confidential text here..."
            className="font-editorial mt-2.5 w-full resize-none rounded-lg border border-[#ecebe6] bg-[#faf9f6] p-2.5 text-xs leading-relaxed text-[#141413] placeholder-[#9c9a92] focus:border-[#a8a59e] focus:bg-white focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#166534]">
              <Lock className="h-3 w-3" />
              {activeCount} secrets masked locally
            </span>
            <button
              type="button"
              disabled={Boolean(status) || !rawText.trim()}
              onClick={() => void runReview(rawText, vault)}
              className="rounded-md border border-[#141413] px-2.5 py-1 text-[11px] font-medium text-[#141413] hover:bg-[#141413] hover:text-white disabled:opacity-40"
            >
              {status ? "Reviewing..." : "Review Safely"}
            </button>
          </div>
          <div className="mt-1 truncate text-[10px] text-[#8a8882]">{sourceLabel}</div>
        </div>

        {/* Status / Error */}
        {status && (
          <div className="flex items-center gap-2 rounded-xl border border-[#e5e4df] bg-white px-3 py-2.5 text-xs text-[#2c2b29]">
            <div className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-[#141413] border-t-transparent" />
            <span>{status}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#991b1b]">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          </div>
        )}

        {/* Compact Workspace Tabs */}
        {(rawText.trim().length > 0 || quickTriage || deepAudit) && (
          <div className="overflow-hidden rounded-xl border border-[#e5e4df] bg-white">
            <div className="flex items-center justify-between border-b border-[#ecebe6] bg-[#faf9f6] px-2 py-1.5">
              <div className="flex items-center gap-1 text-[11px]">
                {(["risks", "reply", "masked", "audit"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActiveTab(t)}
                    className={`rounded-md px-2 py-1 font-medium capitalize transition ${
                      activeTab === t
                        ? "bg-white text-[#141413] shadow-2xs ring-1 ring-[#e5e4df]"
                        : "text-[#6f6e69] hover:text-[#141413]"
                    }`}
                  >
                    {t === "risks"
                      ? `Risks${deepAudit ? ` (${deepAudit.findings.length})` : ""}`
                      : t === "masked"
                        ? `Masked (${activeCount})`
                        : t}
                  </button>
                ))}
              </div>
              {(quickTriage || deepAudit) && (
                <button
                  type="button"
                  onClick={() => setShowRealNames((v) => !v)}
                  title="Toggle Real Names vs Placeholders"
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-[#166534] hover:bg-[#ecfdf5]"
                >
                  {showRealNames ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  {showRealNames ? "Real" : "Tokens"}
                </button>
              )}
            </div>

            <div className="max-h-[420px] overflow-y-auto p-3 text-xs">
              {activeTab === "risks" && (
                <div className="space-y-3">
                  {!quickTriage && !deepAudit && (
                    <p className="py-4 text-center text-[#6f6e69]">
                      {activeCount} sensitive details are already shielded locally. Click{" "}
                      <strong>Review Safely</strong> to spot hidden clause risks.
                    </p>
                  )}

                  {(deepAudit || quickTriage) && (
                    <div className="rounded-lg border border-[#e5e4df] bg-[#faf9f6] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-[#fef2f2] px-1.5 py-0.5 text-[11px] font-semibold text-[#991b1b]">
                          Risk {deepAudit?.riskScore ?? quickTriage?.riskScore}/100
                        </span>
                        <span className="font-mono text-[10px] text-[#6f6e69]">
                          {deepAudit?.inferenceSource ?? quickTriage?.inferenceSource}
                        </span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-[#3f3e3b]">
                        {renderText(deepAudit?.executiveSummary || quickTriage?.summary || "")}
                      </p>
                    </div>
                  )}

                  {deepAudit?.findings.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg border border-[#e5e4df] border-l-[3px] border-l-[#b91c1c] p-3"
                    >
                      <div className="font-semibold text-[#141413]">{renderText(f.title)}</div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#44433f]">
                        {renderText(f.whyRisky)}
                      </p>
                      <div className="mt-2 rounded bg-[#f4f9f6] p-2 text-[11px] text-[#14532d]">
                        <strong>Rewrite: </strong>
                        {renderText(f.suggestedRewrite)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "reply" && (
                <div>
                  {deepAudit ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#141413]">
                          {renderText(deepAudit.negotiationEmailSubject)}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyReply}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#141413] px-2 py-1 text-[11px] font-medium text-white"
                        >
                          {copiedReply ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedReply ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <div className="font-editorial whitespace-pre-wrap rounded-lg border border-[#ecebe6] bg-[#faf9f6] p-3 text-[12.5px] leading-relaxed text-[#1f1f1d]">
                        {renderText(deepAudit.negotiationEmailBody)}
                      </div>
                    </div>
                  ) : (
                    <p className="py-4 text-center text-[#6f6e69]">
                      Run <strong>Review Safely</strong> to draft a ready-to-send reply email.
                    </p>
                  )}
                </div>
              )}

              {activeTab === "masked" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-[#166534]">
                    <span>Zero-leak check: {leakAudit.passed ? "PASSED (0 leaked)" : "BLOCKED"}</span>
                    <span>{leakAudit.outboundBytes} bytes</span>
                  </div>
                  <div className="font-editorial whitespace-pre-wrap rounded-lg border border-[#ecebe6] bg-[#faf9f6] p-3 text-[12px] leading-relaxed text-[#292826]">
                    {renderHighlighted(redactedText)}
                  </div>
                  <div className="space-y-1">
                    {vault.map((entry) => (
                      <label
                        key={entry.token}
                        className="flex cursor-pointer items-center gap-2 rounded border border-[#ecebe6] px-2 py-1.5 text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={entry.enabled}
                          onChange={() => handleToggleEntry(entry.token)}
                          className="accent-[#141413]"
                        />
                        <span className="font-mono font-medium text-[#166534]">{entry.token}</span>
                        <span className="truncate text-[#5c5b57]">{entry.original}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "audit" && (
                <div className="space-y-2">
                  {telemetry.length === 0 ? (
                    <p className="py-4 text-center text-[#6f6e69]">
                      No Firebase AI Logic calls logged yet.
                    </p>
                  ) : (
                    telemetry.map((evt) => (
                      <div key={evt.id} className="rounded-lg border border-[#ecebe6] p-2.5">
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span>{evt.label}</span>
                          <span className="font-mono text-[10px] text-[#166534]">
                            {evt.actualSource}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#6f6e69]">
                          <span>{evt.requestedMode}</span>
                          <span>&middot;</span>
                          <span>{evt.latencyMs}ms</span>
                          {evt.payloadHash && (
                            <span className="inline-flex items-center gap-0.5 text-[#166534]">
                              <Fingerprint className="h-3 w-3" />
                              {evt.payloadHash}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="flex items-center justify-between border-t border-[#e5e4df] px-3.5 py-2 text-[10px] text-[#7c7a74]">
        <span>Zero-Leak Core SDK</span>
        <a
          href="https://lenhihaoseo.github.io/veildesk/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#141413] hover:underline"
        >
          Full Web App <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </footer>

      <FirebaseConfigModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          setError(null);
          void refreshEnv();
        }}
        env={env}
        nanoWarmupProgress={nanoProgress}
        nanoWarmupStatus={nanoStatus}
        onWarmupNano={handleWarmupNano}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SidePanelApp />
  </StrictMode>
);
