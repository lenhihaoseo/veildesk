import { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Cpu,
  Eye,
  FileCode2,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { LeakAuditReport, VaultCategory, VaultEntry } from "../types/hybrid";

interface VaultPanelProps {
  vault: VaultEntry[];
  redactedText: string;
  leakAudit: LeakAuditReport;
  lastCloudPayload: string | null;
  onToggleEntry: (token: string) => void;
  onAddCustomSecret: (secret: string, category: VaultCategory) => void;
}

const ORIGIN_BADGE: Record<VaultEntry["origin"], { label: string; cls: string }> = {
  ON_DEVICE_NANO: {
    label: "Gemini Nano",
    cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  DETERMINISTIC_GUARD: {
    label: "Guard",
    cls: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  },
  USER_MANUAL: {
    label: "Manual",
    cls: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  },
};

export function VaultPanel({
  vault,
  redactedText,
  leakAudit,
  lastCloudPayload,
  onToggleEntry,
  onAddCustomSecret,
}: VaultPanelProps) {
  const [tab, setTab] = useState<"vault" | "redacted" | "wire">("vault");
  const [customSecret, setCustomSecret] = useState("");
  const [customCat, setCustomCat] = useState<VaultCategory>("CUSTOM");
  const [copied, setCopied] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (customSecret.trim().length < 2) return;
    onAddCustomSecret(customSecret.trim(), customCat);
    setCustomSecret("");
  };

  const handleCopyRedacted = async () => {
    const content = tab === "wire" && lastCloudPayload ? lastCloudPayload : redactedText;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // Highlight [TOKEN] chips cleanly inside redacted preview
  const renderHighlightedRedacted = (text: string) => {
    const parts = text.split(/(\[[A-Z0-9_]+_\d+\])/g);
    return parts.map((part, i) =>
      /^\[[A-Z0-9_]+_\d+\]$/.test(part) ? (
        <span
          key={i}
          className="mx-0.5 inline-block rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300"
        >
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl">
      {/* Header */}
      <div className="border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">
              2. On-Device Privacy Vault
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
            <Cpu className="h-3 w-3" />
            ONLY_ON_DEVICE
          </span>
        </div>

        {/* Zero-Leak Pre-flight Proof Banner */}
        <div
          className={`mt-2.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
            leakAudit.passed
              ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-200"
              : "border-rose-500/50 bg-rose-950/50 text-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {leakAudit.passed ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>
              {leakAudit.passed ? (
                <>
                  <strong>Zero-Leak Firewall PASSED</strong> — {leakAudit.shieldedCount} secrets
                  masked locally
                </>
              ) : (
                <>
                  <strong>CLOUD BLOCKED</strong> — {leakAudit.leakedEntries.length} raw secrets
                  detected
                </>
              )}
            </span>
          </div>
          <span className="font-mono text-[10px] opacity-80">{leakAudit.outboundBytes} B</span>
        </div>

        {/* Sub-tabs */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-950/90 p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab("vault")}
            className={`rounded-lg py-1.5 font-medium transition ${
              tab === "vault"
                ? "bg-slate-800 text-white shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Token Vault ({vault.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("redacted")}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium transition ${
              tab === "redacted"
                ? "bg-slate-800 text-white shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Masked Doc
          </button>
          <button
            type="button"
            onClick={() => setTab("wire")}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium transition ${
              tab === "wire"
                ? "bg-sky-500/20 text-sky-200 shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Wire Proof
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === "vault" && (
          <div className="space-y-3">
            {/* Add manual custom secret */}
            <form onSubmit={handleAdd} className="flex gap-1.5">
              <input
                type="text"
                value={customSecret}
                onChange={(e) => setCustomSecret(e.target.value)}
                placeholder="Mask extra word/codename (e.g. Horizon)..."
                className="min-w-0 flex-1 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <select
                value={customCat}
                onChange={(e) => setCustomCat(e.target.value as VaultCategory)}
                className="rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1.5 text-[11px] text-slate-300 focus:outline-none"
              >
                <option value="CUSTOM">CUSTOM</option>
                <option value="PERSON">PERSON</option>
                <option value="ORG">ORG</option>
                <option value="FINANCIAL">FINANCIAL</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
              >
                <Plus className="h-3.5 w-3.5" />
                Mask
              </button>
            </form>

            {vault.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                Click <strong className="text-emerald-300">1. Shield PII</strong> or{" "}
                <strong className="text-white">Run Full Pipeline</strong> to extract sensitive
                identifiers locally on-device.
              </div>
            ) : (
              <div className="space-y-2">
                {vault.map((entry) => {
                  const badge = ORIGIN_BADGE[entry.origin];
                  return (
                    <label
                      key={entry.token}
                      className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-2.5 transition ${
                        entry.enabled
                          ? "border-slate-800 bg-slate-950/75 hover:border-slate-700"
                          : "border-slate-800/40 bg-slate-950/30 opacity-55"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 overflow-hidden">
                        <input
                          type="checkbox"
                          checked={entry.enabled}
                          onChange={() => onToggleEntry(entry.token)}
                          className="mt-1 h-3.5 w-3.5 accent-emerald-500"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-emerald-300">
                              {entry.token}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              ×{entry.occurrences}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-slate-300">
                            {entry.original}
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === "redacted" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Safe anonymized view ready for hybrid inference</span>
              <button
                type="button"
                onClick={handleCopyRedacted}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                {copied ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-xs leading-relaxed text-slate-200">
              {renderHighlightedRedacted(redactedText)}
            </div>
          </div>
        )}

        {tab === "wire" && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-3 text-xs text-sky-200">
              <div className="font-semibold">Cloud Payload Inspector (Zero-Leak Proof)</div>
              <p className="mt-1 text-[11px] text-sky-200/80">
                Inspect the exact text string dispatched to Firebase AI Logic Cloud. Verify that
                zero real names, SSNs, salaries, or secret keys cross the network boundary.
              </p>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Status:{" "}
                <strong className="text-emerald-400">
                  {lastCloudPayload ? "Captured from Stage 3 Dispatch" : "Pre-Flight Preview"}
                </strong>
              </span>
              <button
                type="button"
                onClick={handleCopyRedacted}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3 w-3" />
                Copy Wire Payload
              </button>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-sky-100">
              {lastCloudPayload || redactedText}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
