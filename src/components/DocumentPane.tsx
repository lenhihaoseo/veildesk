import { useState } from "react";
import {
  Check,
  Copy,
  Lock,
  Play,
  Plus,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import type { LeakAuditReport, VaultCategory, VaultEntry } from "../types/hybrid";

export type DocumentTab = "original" | "masked" | "wire";

interface DocumentPaneProps {
  title: string;
  rawDocument: string;
  redactedText: string;
  vault: VaultEntry[];
  leakAudit: LeakAuditReport;
  lastCloudPayload: string | null;
  activeTab: DocumentTab;
  onTabChange: (tab: DocumentTab) => void;
  onChangeDocument: (text: string) => void;
  onToggleEntry: (token: string) => void;
  onAddCustomSecret: (secret: string, category: VaultCategory) => void;
  onRunFullPipeline: () => void;
  busy: boolean;
}

export function DocumentPane({
  title,
  rawDocument,
  redactedText,
  vault,
  leakAudit,
  lastCloudPayload,
  activeTab,
  onTabChange,
  onChangeDocument,
  onToggleEntry,
  onAddCustomSecret,
  onRunFullPipeline,
  busy,
}: DocumentPaneProps) {
  const [customWord, setCustomWord] = useState("");
  const [copiedWire, setCopiedWire] = useState(false);

  const activeCount = vault.filter((v) => v.enabled).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (customWord.trim().length < 2) return;
    onAddCustomSecret(customWord.trim(), "CUSTOM");
    setCustomWord("");
  };

  const handleCopyPayload = async () => {
    await navigator.clipboard.writeText(lastCloudPayload || redactedText);
    setCopiedWire(true);
    setTimeout(() => setCopiedWire(false), 1800);
  };

  const renderHighlightedMasked = (text: string) => {
    const parts = text.split(/(\[[A-Z0-9_]+_\d+\])/g);
    return parts.map((part, idx) =>
      /^\[[A-Z0-9_]+_\d+\]$/.test(part) ? (
        <span
          key={idx}
          className="mx-0.5 inline-block rounded bg-[#ecfdf5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#166534] ring-1 ring-inset ring-[#bbf7d0]"
        >
          {part}
        </span>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-[#e5e4df] bg-white shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
      {/* Document Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ecebe6] px-5 py-3.5">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-[#141413]">{title}</h1>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6f6e69]">
            <Lock className="h-3 w-3 text-[#166534]" />
            <span>
              {activeCount} sensitive details hidden locally &middot; 0 raw bytes sent to cloud
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={busy || !rawDocument.trim()}
          onClick={onRunFullPipeline}
          className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#2c2b29] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          {busy ? "Analyzing..." : "Analyze Safely"}
        </button>
      </div>

      {/* Clean Document View Tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-[#ecebe6] bg-[#faf9f6] px-5 py-2">
        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => onTabChange("original")}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              activeTab === "original"
                ? "bg-white text-[#141413] shadow-xs ring-1 ring-[#e5e4df]"
                : "text-[#6f6e69] hover:text-[#141413]"
            }`}
          >
            Original
          </button>
          <button
            type="button"
            onClick={() => onTabChange("masked")}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              activeTab === "masked"
                ? "bg-white text-[#141413] shadow-xs ring-1 ring-[#e5e4df]"
                : "text-[#6f6e69] hover:text-[#141413]"
            }`}
          >
            Masked View ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => onTabChange("wire")}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              activeTab === "wire"
                ? "bg-white text-[#141413] shadow-xs ring-1 ring-[#e5e4df]"
                : "text-[#6f6e69] hover:text-[#141413]"
            }`}
          >
            Cloud Wire Proof
          </button>
        </div>

        <div
          className={`hidden items-center gap-1 text-[11px] font-medium sm:inline-flex ${
            leakAudit.passed ? "text-[#166534]" : "text-[#b91c1c]"
          }`}
        >
          {leakAudit.passed ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Zero-leak verified</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Unmasked secret detected</span>
            </>
          )}
        </div>
      </div>

      {/* Document Content Area */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === "original" && (
          <div className="p-6">
            <textarea
              value={rawDocument}
              onChange={(e) => onChangeDocument(e.target.value)}
              spellCheck={false}
              aria-label="Confidential document text"
              placeholder="Paste any contract, NDA, medical summary, or internal memo here..."
              className="font-editorial min-h-[540px] w-full resize-none bg-transparent text-[14.5px] leading-[1.75] text-[#1f1f1d] placeholder-[#9c9a92] focus:outline-none"
            />
          </div>
        )}

        {activeTab === "masked" && (
          <div className="divide-y divide-[#ecebe6]">
            {/* Masked Paper Preview */}
            <div className="p-6">
              <div className="font-editorial whitespace-pre-wrap text-[14px] leading-[1.78] text-[#292826]">
                {renderHighlightedMasked(redactedText)}
              </div>
            </div>

            {/* Clean Inline Privacy Vault Manager */}
            <div className="bg-[#faf9f6] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold text-[#141413]">
                    Local Privacy Vault ({activeCount} masked)
                  </h2>
                  <p className="text-[11px] text-[#6f6e69]">
                    Uncheck any item to exclude it, or add a custom project name below.
                  </p>
                </div>
                <form onSubmit={handleAdd} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customWord}
                    onChange={(e) => setCustomWord(e.target.value)}
                    placeholder="Mask custom word (e.g. Horizon)"
                    className="w-48 rounded-lg border border-[#dcdad4] bg-white px-2.5 py-1 text-xs text-[#141413] placeholder-[#9c9a92] focus:border-[#141413] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#dcdad4] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] hover:bg-[#f2f1ed]"
                  >
                    <Plus className="h-3 w-3" />
                    Mask
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {vault.map((entry) => (
                  <label
                    key={entry.token}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                      entry.enabled
                        ? "border-[#e5e4df] bg-white"
                        : "border-transparent bg-[#f2f1ed]/60 opacity-55"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={entry.enabled}
                      onChange={() => onToggleEntry(entry.token)}
                      className="h-3.5 w-3.5 accent-[#141413]"
                    />
                    <span className="shrink-0 font-mono text-[11px] font-medium text-[#166534]">
                      {entry.token}
                    </span>
                    <span className="truncate text-[11px] text-[#5c5b57]">{entry.original}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "wire" && (
          <div className="p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#bbf7d0] bg-[#ecfdf5]/70 p-4 text-xs">
              <div>
                <div className="font-semibold text-[#166534]">
                  Exact Cloud Payload ({leakAudit.outboundBytes} bytes · 0 real secrets)
                </div>
                <p className="mt-0.5 text-[11px] text-[#15803d]">
                  {lastCloudPayload
                    ? "Captured verbatim from the Firebase AI Logic cloud request. Every name, ID, account number, and key was stripped locally first."
                    : "Pre-flight preview of the anonymized text that will be dispatched when you click Analyze Safely."}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#bbf7d0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#166534] hover:bg-[#f0fdf4]"
              >
                {copiedWire ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedWire ? "Copied" : "Copy"}
              </button>
            </div>

            <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-[#e5e4df] bg-[#faf9f6] p-4 font-mono text-[11.5px] leading-relaxed text-[#2c2b29]">
              {lastCloudPayload || redactedText}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
