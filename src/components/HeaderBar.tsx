import {
  Cloud,
  CloudOff,
  Cpu,
  Download,
  Settings,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { EnvironmentCapabilities } from "../types/hybrid";

interface HeaderBarProps {
  env: EnvironmentCapabilities;
  forceOfflineLocal: boolean;
  onToggleForceOffline: () => void;
  nanoWarmupProgress: number | null;
  nanoWarmupStatus: string | null;
  onWarmupNano: () => void;
  onOpenFirebaseModal: () => void;
}

export function HeaderBar({
  env,
  forceOfflineLocal,
  onToggleForceOffline,
  nanoWarmupProgress,
  nanoWarmupStatus,
  onWarmupNano,
  onOpenFirebaseModal,
}: HeaderBarProps) {
  const effectiveOnline = env.online && !forceOfflineLocal;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950 to-sky-950 shadow-lg shadow-emerald-950/40">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                VeilDesk
              </h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Firebase Hybrid AI
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Zero-Leak Privacy Firewall &amp; Split-Brain Document Negotiator
            </p>
          </div>
        </div>

        {/* Live Status & Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chrome Gemini Nano Pill */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-xs">
            <Cpu
              className={`h-3.5 w-3.5 ${
                env.promptApiStatus === "available"
                  ? "text-emerald-400"
                  : env.promptApiStatus === "downloadable" || env.promptApiStatus === "downloading"
                    ? "text-amber-400"
                    : "text-slate-400"
              }`}
            />
            <span className="text-slate-300">
              Nano:{" "}
              <strong
                className={
                  env.promptApiStatus === "available"
                    ? "text-emerald-300"
                    : env.promptApiStatus === "downloadable" || env.promptApiStatus === "downloading"
                      ? "text-amber-300"
                      : "text-slate-400"
                }
              >
                {env.promptApiStatus === "available"
                  ? "Ready On-Device"
                  : env.promptApiStatus === "downloadable"
                    ? "Downloadable"
                    : env.promptApiStatus === "downloading"
                      ? "Downloading..."
                      : "Cloud Fallback"}
              </strong>
            </span>
            {(env.promptApiStatus === "downloadable" || env.promptApiStatus === "available") && (
              <button
                type="button"
                onClick={onWarmupNano}
                disabled={nanoWarmupProgress !== null && nanoWarmupProgress < 1}
                title="Initialize on-device Gemini Nano via model.initializeDeviceModel()"
                className="ml-1 inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
              >
                <Download className="h-3 w-3" />
                {nanoWarmupProgress !== null && nanoWarmupProgress < 1
                  ? `${Math.round(nanoWarmupProgress * 100)}%`
                  : "Warm Up"}
              </button>
            )}
          </div>

          {/* Offline / Local-Only Simulator Toggle */}
          <button
            type="button"
            onClick={onToggleForceOffline}
            title="Toggle Local-Only / Offline Simulation to test ONLY_ON_DEVICE behavior without disconnecting Wi-Fi"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              effectiveOnline
                ? "border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-700 hover:text-white"
                : "border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            {effectiveOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span>Hybrid Online</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span>{env.online ? "Offline Sim (Local)" : "Browser Offline"}</span>
              </>
            )}
          </button>

          {/* Firebase Cloud Setup Button */}
          <button
            type="button"
            onClick={onOpenFirebaseModal}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              env.firebaseConfigured
                ? "border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
                : "border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            {env.firebaseConfigured ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-sky-400" />
                <span className="max-w-[140px] truncate">{env.firebaseProjectId}</span>
                <Settings className="h-3 w-3 opacity-70" />
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5 text-amber-400" />
                <span>Connect Firebase</span>
              </>
            )}
          </button>
        </div>
      </div>

      {nanoWarmupStatus && (
        <div className="border-t border-slate-800/70 bg-slate-900/90 px-4 py-1.5 text-center text-xs text-slate-300">
          {nanoWarmupStatus}
        </div>
      )}
    </header>
  );
}
