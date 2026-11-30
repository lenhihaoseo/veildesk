import {
  ArrowLeft,
  Puzzle,
  Shield,
  SlidersHorizontal,
  Upload,
  WifiOff,
} from "lucide-react";
import type { EnvironmentCapabilities, SampleDocument } from "../types/hybrid";

interface HeaderBarProps {
  view: "home" | "workspace";
  onGoHome: () => void;
  samples: SampleDocument[];
  selectedDocId: string;
  onSelectSample: (doc: SampleDocument) => void;
  onTriggerUpload: () => void;
  env: EnvironmentCapabilities;
  forceOfflineLocal: boolean;
  onToggleForceOffline: () => void;
  onOpenExtension: () => void;
  onOpenSettings: () => void;
}

const SHORT_LABELS: Record<string, string> = {
  "freelance-nda-trap": "Freelance NDA",
  "clinical-discharge-summary": "Medical Note",
  "internal-security-payroll": "Incident Memo",
};

export function HeaderBar({
  view,
  onGoHome,
  samples,
  selectedDocId,
  onSelectSample,
  onTriggerUpload,
  env,
  forceOfflineLocal,
  onToggleForceOffline,
  onOpenExtension,
  onOpenSettings,
}: HeaderBarProps) {
  const effectiveOnline = env.online && !forceOfflineLocal;
  const nanoReady = env.promptApiStatus === "available";

  return (
    <header className="sticky top-0 z-30 border-b border-[#e5e4df] bg-[#f7f6f3]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand + Back to Home in Workspace */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 text-left transition hover:opacity-85"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#141413] text-[#f7f6f3]">
              <Shield className="h-3.5 w-3.5" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-[#141413]">
              VeilDesk
            </span>
          </button>

          {view === "workspace" && (
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e5e4df] bg-white px-2.5 py-1 text-xs font-medium text-[#5c5b57] transition hover:bg-[#f2f1ed] hover:text-[#141413]"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>New</span>
            </button>
          )}
        </div>

        {/* Center — Compact Document Switcher (Workspace only) */}
        {view === "workspace" && (
          <nav
            aria-label="Example documents"
            className="hidden items-center gap-1 rounded-lg border border-[#e5e4df] bg-white p-1 lg:flex"
          >
            {samples.map((doc) => {
              const active = selectedDocId === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onSelectSample(doc)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-[#141413] text-white"
                      : "text-[#5c5b57] hover:bg-[#f2f1ed] hover:text-[#141413]"
                  }`}
                >
                  {SHORT_LABELS[doc.id] || doc.badge}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#5c5b57] transition hover:bg-[#f2f1ed] hover:text-[#141413]"
            >
              <Upload className="h-3 w-3" />
              Upload
            </button>
          </nav>
        )}

        {/* Right — Quiet Utilities */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenExtension}
            title="Chrome Side Panel Extension"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e4df] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5b57] transition hover:bg-[#f2f1ed] hover:text-[#141413]"
          >
            <Puzzle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Extension</span>
          </button>

          <button
            type="button"
            onClick={onToggleForceOffline}
            title="Switch between Hybrid Online and Offline Local-Only mode"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              effectiveOnline
                ? "border-[#e5e4df] bg-white text-[#5c5b57] hover:border-[#cfccc5] hover:text-[#141413]"
                : "border-[#f59e0b]/40 bg-[#fef3c7] text-[#92400e]"
            }`}
          >
            {effectiveOnline ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[#16a34a]" />
                <span className="hidden sm:inline">
                  {nanoReady ? "On-Device + Cloud" : "Hybrid Cloud"}
                </span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span>Offline</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Firebase AI Logic settings & Gemini Nano setup"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e4df] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5b57] transition hover:bg-[#f2f1ed] hover:text-[#141413]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Engine</span>
          </button>
        </div>
      </div>

      {/* Mobile Document Switcher in Workspace */}
      {view === "workspace" && (
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[#e5e4df] bg-white px-4 py-1.5 lg:hidden">
          {samples.map((doc) => {
            const active = selectedDocId === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => onSelectSample(doc)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                  active ? "bg-[#141413] text-white" : "text-[#5c5b57]"
                }`}
              >
                {SHORT_LABELS[doc.id] || doc.badge}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#5c5b57]"
          >
            <Upload className="h-3 w-3" />
            Upload
          </button>
        </div>
      )}
    </header>
  );
}
