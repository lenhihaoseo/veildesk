import { useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  FileCode2,
  Fingerprint,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { rehydrateText } from "../core/privacyVault";
import type {
  ClauseFinding,
  DeepAuditResult,
  QuickTriageResult,
  TelemetryEvent,
  VaultEntry,
} from "../types/hybrid";

interface ReviewPaneProps {
  vault: VaultEntry[];
  quickTriage: QuickTriageResult | null;
  deepAudit: DeepAuditResult | null;
  telemetry: TelemetryEvent[];
  activeStage: string | null;
  onRunFullPipeline: () => void;
  onOpenWireProof: () => void;
}

const SEVERITY_STYLE: Record<
  ClauseFinding["severity"],
  { border: string; badge: string; label: string }
> = {
  critical: {
    border: "border-l-[#b91c1c]",
    badge: "bg-[#fef2f2] text-[#991b1b] ring-1 ring-inset ring-[#fecaca]",
    label: "Critical",
  },
  high: {
    border: "border-l-[#d97706]",
    badge: "bg-[#fffbeb] text-[#92400e] ring-1 ring-inset ring-[#fde68a]",
    label: "High",
  },
  medium: {
    border: "border-l-[#0369a1]",
    badge: "bg-[#f0f9ff] text-[#075985] ring-1 ring-inset ring-[#bae6fd]",
    label: "Medium",
  },
  low: {
    border: "border-l-[#78716c]",
    badge: "bg-[#f5f5f4] text-[#57534e] ring-1 ring-inset ring-[#e7e5e4]",
    label: "Low",
  },
};

export function ReviewPane({
  vault,
  quickTriage,
  deepAudit,
  telemetry,
  activeStage,
  onRunFullPipeline,
  onOpenWireProof,
}: ReviewPaneProps) {
  const [tab, setTab] = useState<"risks" | "email" | "audit">("risks");
  const [showRealNames, setShowRealNames] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const renderText = (txt: string) => (showRealNames ? rehydrateText(txt, vault) : txt);

  const handleCopyEmail = async () => {
    if (!deepAudit) return;
    const subject = renderText(deepAudit.negotiationEmailSubject);
    const body = renderText(deepAudit.negotiationEmailBody);
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  const hasResults = Boolean(quickTriage || deepAudit);

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-[#e5e4df] bg-white shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ecebe6] px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-[#141413]">Review &amp; Reply</h2>
          <p className="mt-0.5 text-xs text-[#6f6e69]">
            {deepAudit
              ? `Risk score ${deepAudit.riskScore}/100 · ${deepAudit.findings.length} issues spotted`
              : quickTriage
                ? `Initial risk score ${quickTriage.riskScore}/100 · drafting full rewrites...`
                : activeStage
                  ? "Checking masked text with private Hybrid AI..."
                  : "Risk findings and tailored reply email appear here"}
          </p>
        </div>

        {hasResults && (
          <button
            type="button"
            onClick={() => setShowRealNames((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showRealNames
                ? "border-[#bbf7d0] bg-[#ecfdf5] text-[#166534]"
                : "border-[#dcdad4] bg-[#faf9f6] text-[#3f3e3b]"
            }`}
          >
            {showRealNames ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showRealNames ? "Real Names" : "Hidden Placeholders"}
          </button>
        )}
      </div>

      {/* Tabs */}
      {(hasResults || telemetry.length > 0) && (
        <div className="flex items-center justify-between gap-2 border-b border-[#ecebe6] bg-[#faf9f6] px-5 py-2">
          <div className="flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setTab("risks")}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                tab === "risks"
                  ? "bg-white text-[#141413] shadow-xs ring-1 ring-[#e5e4df]"
                  : "text-[#6f6e69] hover:text-[#141413]"
              }`}
            >
              Key Risks{deepAudit ? ` (${deepAudit.findings.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setTab("email")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                tab === "email"
                  ? "bg-white text-[#141413] shadow-xs ring-1 ring-[#e5e4df]"
                  : "text-[#6f6e69] hover:text-[#141413]"
              }`}
            >
              <Mail className="h-3 w-3" />
              Reply Email
            </button>
            <button
              type="button"
              onClick={() => setTab("audit")}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                tab === "audit"
                  ? "bg-white text-[#141413] shadow-xs ring-1 ring-[#e5e4df]"
                  : "text-[#6f6e69] hover:text-[#141413]"
              }`}
            >
              Privacy &amp; AI Log ({telemetry.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenWireProof}
            className="hidden items-center gap-1 text-[11px] font-medium text-[#5c5b57] hover:text-[#141413] sm:inline-flex"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            What Cloud Saw
          </button>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Live Progressive Status */}
        {activeStage && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#e5e4df] bg-[#faf9f6] px-4 py-3 text-xs text-[#2c2b29]">
            <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#141413] border-t-transparent" />
            <span>{activeStage}</span>
          </div>
        )}

        {/* Skeleton while waiting for very first result */}
        {!hasResults && activeStage && (
          <div className="space-y-3">
            <div className="h-20 animate-pulse rounded-xl bg-[#f2f1ed]" />
            <div className="h-28 animate-pulse rounded-xl bg-[#f2f1ed]/80" />
            <div className="h-28 animate-pulse rounded-xl bg-[#f2f1ed]/60" />
          </div>
        )}

        {/* Minimal idle fallback if user edited doc without running */}
        {!hasResults && !activeStage && (
          <div className="mx-auto flex max-w-sm flex-col items-center justify-center py-14 text-center">
            <ShieldCheck className="h-8 w-8 text-[#166534]" />
            <h3 className="font-editorial mt-3 text-lg font-normal text-[#141413]">
              Ready to check for hidden traps
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6f6e69]">
              Your private details are already masked locally. Click below to run the safe review.
            </p>
            <button
              type="button"
              onClick={onRunFullPipeline}
              className="mt-4 rounded-lg bg-[#141413] px-4 py-2 text-xs font-medium text-white hover:bg-[#2c2b29]"
            >
              Review Safely
            </button>
          </div>
        )}

        {/* TAB 1: KEY RISKS */}
        {hasResults && tab === "risks" && (
          <div className="space-y-5">
            {(deepAudit || quickTriage) && (
              <div className="rounded-xl border border-[#e5e4df] bg-[#faf9f6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                        (deepAudit?.riskScore ?? quickTriage?.riskScore ?? 0) >= 75
                          ? "bg-[#fef2f2] text-[#991b1b] ring-1 ring-inset ring-[#fecaca]"
                          : "bg-[#fffbeb] text-[#92400e] ring-1 ring-inset ring-[#fde68a]"
                      }`}
                    >
                      Risk {deepAudit?.riskScore ?? quickTriage?.riskScore}/100
                    </span>
                    <span className="text-xs font-semibold text-[#141413]">
                      {renderText(
                        deepAudit?.verdict || quickTriage?.riskLevel || "Review Complete"
                      )}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6f6e69]">
                    {(deepAudit?.inferenceSource ?? quickTriage?.inferenceSource) === "ON_DEVICE" ? (
                      <Cpu className="h-3 w-3 text-[#166534]" />
                    ) : (
                      <Cloud className="h-3 w-3 text-[#0369a1]" />
                    )}
                    {deepAudit?.inferenceSource ?? quickTriage?.inferenceSource} &middot;{" "}
                    {deepAudit?.latencyMs ?? quickTriage?.latencyMs}ms
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#44433f]">
                  {renderText(deepAudit?.executiveSummary || quickTriage?.summary || "")}
                </p>
              </div>
            )}

            {/* Progressive Quick Triage red flags while Stage 3 finishes */}
            {quickTriage && !deepAudit && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#141413]">Immediate Red Flags</div>
                <ul className="space-y-2 text-xs text-[#3f3e3b]">
                  {quickTriage.redFlags.map((flag, i) => (
                    <li
                      key={i}
                      className="rounded-lg border border-[#e5e4df] border-l-[3px] border-l-[#d97706] bg-white px-3.5 py-2.5"
                    >
                      {renderText(flag)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Deep Clause Findings */}
            {deepAudit && (
              <div className="space-y-3.5">
                {deepAudit.findings.map((finding) => {
                  const st = SEVERITY_STYLE[finding.severity];
                  return (
                    <article
                      key={finding.id}
                      className={`rounded-xl border border-[#e5e4df] border-l-[3px] ${st.border} bg-white p-4`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[13px] font-semibold text-[#141413]">
                          {renderText(finding.title)}
                        </h3>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${st.badge}`}
                        >
                          {st.label}
                        </span>
                      </div>

                      {finding.excerpt && (
                        <blockquote className="font-editorial mt-2 border-l-2 border-[#e5e4df] pl-3 text-xs italic text-[#5c5b57]">
                          &ldquo;{renderText(finding.excerpt)}&rdquo;
                        </blockquote>
                      )}

                      <p className="mt-2.5 text-xs leading-relaxed text-[#3f3e3b]">
                        {renderText(finding.whyRisky)}
                      </p>

                      <div className="mt-3 rounded-lg bg-[#f4f9f6] px-3.5 py-2.5 text-xs text-[#14532d] ring-1 ring-inset ring-[#dcfce7]">
                        <span className="font-semibold">Suggested revision: </span>
                        {renderText(finding.suggestedRewrite)}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REPLY EMAIL */}
        {hasResults && tab === "email" && (
          <div>
            {deepAudit ? (
              <div className="overflow-hidden rounded-xl border border-[#e5e4df] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ecebe6] bg-[#faf9f6] px-4 py-3">
                  <div className="text-xs">
                    <span className="text-[#6f6e69]">Subject: </span>
                    <span className="font-semibold text-[#141413]">
                      {renderText(deepAudit.negotiationEmailSubject)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2c2b29]"
                  >
                    {copiedEmail ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedEmail ? "Copied" : "Copy Email"}
                  </button>
                </div>

                <div className="font-editorial whitespace-pre-wrap p-5 text-[14px] leading-[1.75] text-[#1f1f1d]">
                  {renderText(deepAudit.negotiationEmailBody)}
                </div>

                <div className="flex items-center justify-between border-t border-[#ecebe6] bg-[#faf9f6] px-4 py-2.5 text-[11px] text-[#6f6e69]">
                  <span className="inline-flex items-center gap-1.5 text-[#166534]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {showRealNames
                      ? "Real names restored locally on your device — never sent to cloud."
                      : "Showing exact placeholders returned by Firebase Cloud."}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRealNames((v) => !v)}
                    className="font-medium text-[#141413] underline underline-offset-2"
                  >
                    {showRealNames ? "View placeholders" : "Restore real names"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#dcdad4] p-8 text-center text-xs text-[#6f6e69]">
                Drafting your ready-to-send reply email...
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PRIVACY & AI LOG (Firebase Hybrid Proof + SHA-256 Receipts) */}
        {(hasResults || telemetry.length > 0) && tab === "audit" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[#e5e4df] bg-[#faf9f6] p-3">
                <div className="text-[11px] text-[#6f6e69]">Raw Secrets Leaked</div>
                <div className="mt-0.5 text-base font-semibold text-[#166534]">0 bytes</div>
              </div>
              <div className="rounded-xl border border-[#e5e4df] bg-[#faf9f6] p-3">
                <div className="text-[11px] text-[#6f6e69]">On-Device / Cloud</div>
                <div className="mt-0.5 text-base font-semibold text-[#141413]">
                  {telemetry.filter((t) => t.actualSource === "ON_DEVICE").length} local &middot;{" "}
                  {telemetry.filter((t) => t.actualSource === "IN_CLOUD").length} cloud
                </div>
              </div>
              <div className="rounded-xl border border-[#e5e4df] bg-[#faf9f6] p-3">
                <div className="text-[11px] text-[#6f6e69]">Protected Items</div>
                <div className="mt-0.5 text-base font-semibold text-[#141413]">
                  {vault.filter((v) => v.enabled).length} hidden
                </div>
              </div>
            </div>

            <div className="divide-y divide-[#ecebe6] overflow-hidden rounded-xl border border-[#e5e4df]">
              {telemetry.map((evt) => (
                <div key={evt.id} className="bg-white p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#141413]">{evt.label}</span>
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span className="rounded bg-[#f2f1ed] px-1.5 py-0.5 text-[#3f3e3b]">
                        {evt.requestedMode}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          evt.actualSource === "ON_DEVICE"
                            ? "bg-[#ecfdf5] text-[#166534]"
                            : evt.actualSource === "IN_CLOUD"
                              ? "bg-[#f0f9ff] text-[#075985]"
                              : "bg-[#fef3c7] text-[#92400e]"
                        }`}
                      >
                        {evt.actualSource}
                      </span>
                      <span className="text-[#6f6e69]">{evt.latencyMs}ms</span>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6f6e69]">
                    <span>
                      {evt.cloudBytesSent === 0
                        ? "0 bytes sent to cloud"
                        : `${evt.cloudBytesSent} redacted bytes sent`}
                    </span>
                    {evt.payloadHash && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#faf9f6] px-1.5 py-0.5 font-mono text-[10px] text-[#3f3e3b] ring-1 ring-inset ring-[#e5e4df]">
                        <Fingerprint className="h-3 w-3 text-[#166534]" />
                        {evt.payloadHash}
                      </span>
                    )}
                  </div>
                  {evt.note && <p className="mt-1 text-[11px] text-[#6f6e69]">{evt.note}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
