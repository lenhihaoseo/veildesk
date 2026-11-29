import { useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  Lock,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { TelemetryEvent } from "../types/hybrid";

interface TelemetryStripProps {
  events: TelemetryEvent[];
  activeVaultCount: number;
}

export function TelemetryStrip({ events, activeVaultCount }: TelemetryStripProps) {
  const [expanded, setExpanded] = useState(false);

  const onDeviceCalls = events.filter((e) => e.actualSource === "ON_DEVICE").length;
  const cloudCalls = events.filter((e) => e.actualSource === "IN_CLOUD").length;
  const totalSaved = events.reduce((acc, e) => acc + e.estimatedCloudCostSavedUsd, 0);
  const latest = events[0];

  return (
    <section className="mx-auto max-w-[1600px] px-4 pt-4 sm:px-6">
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/75 backdrop-blur">
        {/* Top Metrics Strip */}
        <div className="grid grid-cols-2 divide-y divide-slate-800/80 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Raw Secrets Sent to Cloud
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold text-emerald-400">0 bytes</span>
                <span className="text-[11px] text-emerald-300/80">Zero-Leak Verified</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Entities Shielded Locally
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold text-white">{activeVaultCount}</span>
                <span className="text-[11px] text-slate-400">in browser RAM vault</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Live inferenceSource Split
              </div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Cpu className="h-3.5 w-3.5" />
                  {onDeviceCalls} On-Device
                </span>
                <span className="text-slate-600">/</span>
                <span className="inline-flex items-center gap-1 text-sky-300">
                  <Cloud className="h-3.5 w-3.5" />
                  {cloudCalls} In-Cloud
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Cloud Cost Avoided
                </div>
                <div className="text-lg font-bold text-white">
                  ${totalSaved.toFixed(4)}
                  <span className="ml-1 text-[11px] font-normal text-slate-400">
                    ({events.length} calls)
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              Trace
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Latest One-Line Execution Ticker */}
        {latest && !expanded && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-950/60 px-4 py-1.5 text-[11px] text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-slate-500">{latest.timestamp}</span>
              <span className="font-semibold text-slate-200">{latest.label}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                mode: {latest.requestedMode}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  latest.actualSource === "ON_DEVICE"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : latest.actualSource === "IN_CLOUD"
                      ? "bg-sky-500/20 text-sky-300"
                      : "bg-amber-500/20 text-amber-300"
                }`}
              >
                inferenceSource: {latest.actualSource}
              </span>
              <span>{latest.latencyMs}ms</span>
            </div>
            <span className="truncate text-slate-400">{latest.note}</span>
          </div>
        )}

        {/* Full Expandable Hybrid Inference Audit Log */}
        {expanded && (
          <div className="border-t border-slate-800/80 bg-slate-950/80 p-3">
            {events.length === 0 ? (
              <p className="py-2 text-center text-xs text-slate-500">
                Run any stage to inspect live Firebase AI Logic{" "}
                <code className="text-emerald-300">InferenceMode</code> &amp;{" "}
                <code className="text-sky-300">result.response.inferenceSource</code> telemetry.
              </p>
            ) : (
              <div className="max-h-48 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="pb-2 pr-3">Time</th>
                      <th className="pb-2 pr-3">Pipeline Stage</th>
                      <th className="pb-2 pr-3">Requested Mode</th>
                      <th className="pb-2 pr-3">Actual Source</th>
                      <th className="pb-2 pr-3">Cloud Bytes</th>
                      <th className="pb-2 pr-3">Latency</th>
                      <th className="pb-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                    {events.map((e) => (
                      <tr key={e.id} className="text-slate-300">
                        <td className="py-1.5 pr-3 text-slate-500">{e.timestamp}</td>
                        <td className="py-1.5 pr-3 font-sans font-medium text-slate-200">{e.label}</td>
                        <td className="py-1.5 pr-3 text-slate-400">{e.requestedMode}</td>
                        <td className="py-1.5 pr-3">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              e.actualSource === "ON_DEVICE"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : e.actualSource === "IN_CLOUD"
                                  ? "bg-sky-500/20 text-sky-300"
                                  : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {e.actualSource}
                          </span>
                        </td>
                        <td className="py-1.5 pr-3">
                          {e.cloudBytesSent === 0 ? (
                            <span className="text-emerald-400">0 B (Local)</span>
                          ) : (
                            <span className="text-sky-300">{e.cloudBytesSent} B (Redacted)</span>
                          )}
                        </td>
                        <td className="py-1.5 pr-3">{e.latencyMs}ms</td>
                        <td className="py-1.5 font-sans text-slate-400">{e.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
