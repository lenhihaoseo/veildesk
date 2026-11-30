import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Mail,
  Sparkles,
  Zap,
} from "lucide-react";
import { rehydrateText } from "../lib/privacyVault";
import type {
  ActualInferenceSource,
  ClauseFinding,
  DeepAuditResult,
  QuickTriageResult,
  VaultEntry,
} from "../types/hybrid";

interface AnalysisPanelProps {
  vault: VaultEntry[];
  quickTriage: QuickTriageResult | null;
  deepAudit: DeepAuditResult | null;
  activeStage: string | null;
  onRunFullPipeline: () => void;
}

function SourceBadge({ source, latencyMs }: { source: ActualInferenceSource; latencyMs: number }) {
  const isLocal = source === "ON_DEVICE";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
        isLocal
          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
          : "border-sky-500/40 bg-sky-500/15 text-sky-300"
      }`}
    >
      {isLocal ? <Cpu className="h-3 w-3" /> : <Cloud className="h-3 w-3" />}
      {source} · {latencyMs}ms
    </span>
  );
}

const SEVERITY_STYLE: Record<ClauseFinding["severity"], string> = {
  critical: "border-rose-500/50 bg-rose-500/15 text-rose-300",
  high: "border-amber-500/50 bg-amber-500/15 text-amber-300",
  medium: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  low: "border-slate-600 bg-slate-800 text-slate-300",
};

export function AnalysisPanel({
  vault,
  quickTriage,
  deepAudit,
  activeStage,
  onRunFullPipeline,
}: AnalysisPanelProps) {
  const [rehydrateLocal, setRehydrateLocal] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const transform = (txt: string) => (rehydrateLocal ? rehydrateText(txt, vault) : txt);

  const handleCopyEmail = async () => {
    if (!deepAudit) return;
    const subject = transform(deepAudit.negotiationEmailSubject);
    const body = transform(deepAudit.negotiationEmailBody);
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-white">
            3. Split-Brain Hybrid Analysis
          </h2>
        </div>

        {/* Local Re-hydration Toggle — Killer Demo Feature */}
        <button
          type="button"
          onClick={() => setRehydrateLocal((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
            rehydrateLocal
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              : "border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
          }`}
        >
          {rehydrateLocal ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {rehydrateLocal ? "Re-hydrated (Local Real Names)" : "Raw Cloud Output ([TOKENS])"}
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {activeStage && (
          <div className="flex items-center gap-3 rounded-xl border border-sky-500/30 bg-sky-950/40 p-3.5 text-xs text-sky-200">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
            <div>
              <div className="font-semibold">Executing Firebase AI Logic Pipeline...</div>
              <div className="text-[11px] text-sky-300/80">{activeStage}</div>
            </div>
          </div>
        )}

        {!quickTriage && !deepAudit && !activeStage && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-500/35 bg-slate-950/60 p-5 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-sky-500/20 text-emerald-300">
              <Zap className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-white">
              Audit Confidential Docs Without Leaking PII
            </h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-300">
              Click below to watch VeilDesk mask 15 real secrets locally, run instant risk triage,
              send <strong className="text-emerald-300">only [TOKEN] placeholders</strong> to
              Gemini Cloud for deep redlines, and restore real names locally (~7s).
            </p>
            <button
              type="button"
              onClick={onRunFullPipeline}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-950/50 transition hover:brightness-110"
            >
              <Zap className="h-4 w-4 fill-current" />
              Run Live Split-Brain Demo Now
            </button>
            <div className="mt-4 grid w-full grid-cols-3 gap-2 text-left text-[10px]">
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/30 p-2">
                <div className="font-bold text-emerald-300">1. ONLY_ON_DEVICE</div>
                <div className="mt-0.5 text-slate-400">Masks names, SSNs, bank &amp; keys locally</div>
              </div>
              <div className="rounded-lg border border-amber-500/25 bg-amber-950/30 p-2">
                <div className="font-bold text-amber-300">2. PREFER_ON_DEVICE</div>
                <div className="mt-0.5 text-slate-400">Instant risk score + auto cloud fallback</div>
              </div>
              <div className="rounded-lg border border-sky-500/25 bg-sky-950/30 p-2">
                <div className="font-bold text-sky-300">3. PREFER_IN_CLOUD</div>
                <div className="mt-0.5 text-slate-400">Redlines &amp; email on masked text only</div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2 RESULT: Quick Hybrid Triage */}
        {quickTriage && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-200">
                  Stage 2 · Quick Triage (PREFER_ON_DEVICE)
                </span>
              </div>
              <SourceBadge
                source={quickTriage.inferenceSource}
                latencyMs={quickTriage.latencyMs}
              />
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  quickTriage.riskLevel === "CRITICAL"
                    ? "bg-rose-500/20 text-rose-300"
                    : quickTriage.riskLevel === "HIGH"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {quickTriage.riskLevel} · {quickTriage.riskScore}/100
              </div>
              <p className="text-xs text-slate-300">{transform(quickTriage.summary)}</p>
            </div>

            <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
              {quickTriage.redFlags.map((flag, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>{transform(flag)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-[11px] text-slate-300">
              <strong className="text-emerald-300">Next step:</strong>{" "}
              {transform(quickTriage.recommendedAction)}
            </div>
          </div>
        )}

        {/* STAGE 3 RESULT: Deep Redacted Negotiator */}
        {deepAudit && (
          <div className="space-y-4">
            <div className="rounded-xl border border-sky-500/30 bg-slate-950/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud className="h-4 w-4 text-sky-400" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-sky-200">
                    Stage 3 · Deep Negotiator (PREFER_IN_CLOUD)
                  </span>
                </div>
                <SourceBadge
                  source={deepAudit.inferenceSource}
                  latencyMs={deepAudit.latencyMs}
                />
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-white">{transform(deepAudit.verdict)}</h3>
                <span className="shrink-0 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-300">
                  Risk {deepAudit.riskScore}/100
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {transform(deepAudit.executiveSummary)}
              </p>

              {/* Findings List */}
              <div className="mt-4 space-y-3">
                {deepAudit.findings.map((finding) => (
                  <div
                    key={finding.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {transform(finding.title)}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${SEVERITY_STYLE[finding.severity]}`}
                      >
                        {finding.severity}
                      </span>
                    </div>
                    {finding.excerpt && (
                      <blockquote className="mt-2 border-l-2 border-slate-700 pl-2.5 font-mono text-[11px] italic text-slate-400">
                        &ldquo;{transform(finding.excerpt)}&rdquo;
                      </blockquote>
                    )}
                    <p className="mt-2 text-slate-300">
                      <strong className="text-amber-300">Why risky:</strong>{" "}
                      {transform(finding.whyRisky)}
                    </p>
                    <div className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-950/35 p-2.5 text-emerald-100">
                      <strong className="text-emerald-300">Suggested Redline:</strong>{" "}
                      {transform(finding.suggestedRewrite)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Counter-Negotiation Email Card */}
            <div className="rounded-xl border border-emerald-500/30 bg-slate-950/85 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-emerald-200">
                    Ready-to-Send Counter-Proposal Email{" "}
                    {rehydrateLocal ? "(Re-hydrated Locally)" : "(Redacted Tokens)"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/30"
                >
                  {copiedEmail ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Email
                    </>
                  )}
                </button>
              </div>
              <div className="mt-2.5 rounded-lg bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200">
                Subject: {transform(deepAudit.negotiationEmailSubject)}
              </div>
              <div className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs leading-relaxed text-slate-200">
                {transform(deepAudit.negotiationEmailBody)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
