import { useState } from "react";
import { Check, Cloud, Trash2, X } from "lucide-react";
import {
  clearStoredFirebaseConfig,
  getActiveFirebaseConfig,
  parseFirebaseConfigSnippet,
  saveStoredFirebaseConfig,
} from "../lib/firebaseConfig";

interface FirebaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function FirebaseConfigModal({
  isOpen,
  onClose,
  onSaved,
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
  const [cloudModel, setCloudModel] = useState(existing?.cloudModel || "gemini-3.8-flash");
  const [appCheckSiteKey, setAppCheckSiteKey] = useState(existing?.appCheckSiteKey || "");
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = () => {
    setError(null);
    const parsed = parseFirebaseConfigSnippet(snippet);
    if (!parsed) {
      setError(
        "Could not parse apiKey, projectId, and appId. Paste the firebaseConfig JSON or JS snippet from Firebase Console."
      );
      return;
    }
    saveStoredFirebaseConfig({
      ...parsed,
      cloudModel: cloudModel.trim() || "gemini-3.8-flash",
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Firebase AI Logic Configuration (Spark Free Plan)
              </h2>
              <p className="text-xs text-slate-400">
                Stored strictly in your browser&apos;s localStorage — never sent anywhere except Firebase.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-slate-300">
            <p className="font-medium text-sky-300">Quick 2-minute setup (0 USD, no credit card):</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-400">
              <li>
                Open{" "}
                <a
                  href="https://console.firebase.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline"
                >
                  console.firebase.google.com
                </a>{" "}
                &rarr; Create project (Spark Free plan) &rarr; Register a Web App.
              </li>
              <li>
                In the left menu, open <strong>AI Logic</strong> &rarr; Get started &rarr; Enable{" "}
                <strong>Gemini Developer API</strong> (no-cost tier).
              </li>
              <li>
                Paste your public <code className="text-emerald-300">firebaseConfig</code> object below:
              </li>
            </ol>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-300">
              Firebase Web Config (JSON or JS snippet)
            </label>
            <textarea
              value={snippet}
              onChange={(e) => setSnippet(e.target.value)}
              rows={7}
              placeholder={`const firebaseConfig = {\n  apiKey: "AIza...",\n  authDomain: "your-app.firebaseapp.com",\n  projectId: "your-app",\n  storageBucket: "your-app.firebasestorage.app",\n  messagingSenderId: "123456789",\n  appId: "1:123456789:web:abcdef"\n};`}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 placeholder-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-300">
                Cloud Fallback Model (inCloudParams)
              </label>
              <select
                value={cloudModel}
                onChange={(e) => setCloudModel(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (SDK Default / Fastest)</option>
                <option value="gemini-3.8-flash">gemini-3.8-flash (Frontier Flash)</option>
                <option value="gemini-3.8-pro">gemini-3.8-pro (Deepest Legal)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-300">
                App Check reCAPTCHA Site Key (Optional)
              </label>
              <input
                type="text"
                value={appCheckSiteKey}
                onChange={(e) => setAppCheckSiteKey(e.target.value)}
                placeholder="Optional production abuse guard"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Local Override
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <Check className="h-3.5 w-3.5" />
              Save &amp; Connect
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
