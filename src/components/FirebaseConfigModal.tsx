import { useState } from "react";
import { Check, Cpu, Download, Trash2, X } from "lucide-react";
import {
  clearStoredFirebaseConfig,
  getActiveFirebaseConfig,
  parseFirebaseConfigSnippet,
  saveStoredFirebaseConfig,
} from "../lib/firebaseConfig";
import type { EnvironmentCapabilities } from "../types/hybrid";

interface FirebaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  env: EnvironmentCapabilities;
  nanoWarmupProgress: number | null;
  nanoWarmupStatus: string | null;
  onWarmupNano: () => void;
}

export function FirebaseConfigModal({
  isOpen,
  onClose,
  onSaved,
  env,
  nanoWarmupProgress,
  nanoWarmupStatus,
  onWarmupNano,
}: FirebaseConfigModalProps) {
  const existing = getActiveFirebaseConfig();
  const [snippet, setSnippet] = useState(
    existing
      ? JSON.stringify(
          {
            apiKey: existing.apiKey,
            authDomain: existing.authDomain,
            projectId: existing.projectId,
            storageBucket: existing.storageBucket,
            messagingSenderId: existing.messagingSenderId,
            appId: existing.appId,
          },
          null,
          2
        )
      : ""
  );
  const [cloudModel, setCloudModel] = useState(existing?.cloudModel || "gemini-3.5-flash-lite");
  const [appCheckSiteKey, setAppCheckSiteKey] = useState(existing?.appCheckSiteKey || "");
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = () => {
    setError(null);
    const parsed = parseFirebaseConfigSnippet(snippet);
    if (!parsed) {
      setError("Paste a valid firebaseConfig snippet containing apiKey, projectId, and appId.");
      return;
    }
    saveStoredFirebaseConfig({
      ...parsed,
      cloudModel: cloudModel.trim() || "gemini-3.5-flash-lite",
      appCheckSiteKey: appCheckSiteKey.trim() || undefined,
    });
    onSaved();
    onClose();
  };

  const handleClear = () => {
    clearStoredFirebaseConfig();
    setSnippet("");
    setError(null);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl border border-[#e5e4df] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ecebe6] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#141413]">
              Firebase AI Logic &amp; On-Device Engine
            </h2>
            <p className="text-xs text-[#6f6e69]">
              Connected project:{" "}
              <span className="font-mono text-[#141413]">
                {env.firebaseProjectId || "Not configured"}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6f6e69] hover:bg-[#f2f1ed] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {/* On-Device Chrome Gemini Nano Status */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e5e4df] bg-[#faf9f6] p-3.5">
            <div className="flex items-start gap-2.5">
              <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
              <div>
                <div className="font-semibold text-[#141413]">
                  On-Device Chrome Gemini Nano:{" "}
                  <span className="font-normal text-[#5c5b57]">{env.promptApiStatus}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#6f6e69]">
                  {nanoWarmupStatus ||
                    "Calls Firebase SDK model.initializeDeviceModel() when Chrome Prompt API is enabled."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onWarmupNano}
              disabled={nanoWarmupProgress !== null && nanoWarmupProgress < 1}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#d6d3cd] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#f2f1ed] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {nanoWarmupProgress !== null && nanoWarmupProgress < 1
                ? `${Math.round(nanoWarmupProgress * 100)}%`
                : "Warm Up"}
            </button>
          </div>

          {/* Cloud Model Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#3f3e3b]">
                Cloud Fallback Model
              </label>
              <select
                value={cloudModel}
                onChange={(e) => setCloudModel(e.target.value)}
                className="w-full rounded-lg border border-[#dcdad4] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast / Default)</option>
                <option value="gemini-3.8-flash">gemini-3.8-flash (Frontier Flash)</option>
                <option value="gemini-3.8-pro">gemini-3.8-pro (Deep Reasoning)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#3f3e3b]">
                App Check Site Key (Optional)
              </label>
              <input
                type="text"
                value={appCheckSiteKey}
                onChange={(e) => setAppCheckSiteKey(e.target.value)}
                placeholder="reCAPTCHA v3 key"
                className="w-full rounded-lg border border-[#dcdad4] bg-white px-3 py-2 text-xs text-[#141413] placeholder-[#9c9a92] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Custom Firebase Config Override */}
          <div>
            <label className="mb-1 block font-medium text-[#3f3e3b]">
              Override Firebase Web Config (optional — stored in localStorage only)
            </label>
            <textarea
              value={snippet}
              onChange={(e) => setSnippet(e.target.value)}
              rows={6}
              placeholder='{"apiKey": "...", "projectId": "...", "appId": "..."}'
              className="w-full rounded-xl border border-[#dcdad4] bg-[#faf9f6] p-3 font-mono text-[11px] text-[#141413] placeholder-[#9c9a92] focus:border-[#141413] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[#991b1b]">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#ecebe6] px-5 py-3.5">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6f6e69] hover:bg-[#f2f1ed] hover:text-[#991b1b]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset to default
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#dcdad4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#3f3e3b] hover:bg-[#f2f1ed]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#2b2a28]"
            >
              <Check className="h-3.5 w-3.5" />
              Save settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
