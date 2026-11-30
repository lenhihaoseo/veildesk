import { CheckCircle2, Chrome, ExternalLink, Puzzle, ShieldCheck, X } from "lucide-react";

interface ExtensionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ExtensionModal({ isOpen, onClose }: ExtensionModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl border border-[#e5e4df] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ecebe6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141413] text-white">
              <Puzzle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">
                VeilDesk Chrome Side Panel Extension
              </h2>
              <p className="text-xs text-[#6f6e69]">
                Audit Gmail, Google Docs, Upwork &amp; DocuSign without switching tabs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6f6e69] hover:bg-[#f2f1ed] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs text-[#3f3e3b]">
          <div className="rounded-xl border border-[#bbf7d0] bg-[#ecfdf5]/70 p-3.5 text-[#14532d]">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              Same Zero-Leak Core SDK as the Web App
            </div>
            <p className="mt-1 leading-relaxed text-[#166534]">
              Built directly from <code className="font-mono text-[11px]">src/core/</code> as a
              Manifest V3 Side Panel extension. Click <strong>Scan Current Page / Selection</strong>{" "}
              on any contract or email to mask secrets locally and get instant clause rewrites.
            </p>
          </div>

          <ol className="space-y-3">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#141413]" />
              <div>
                <span className="font-semibold text-[#141413]">1. Build locally (10 seconds):</span>{" "}
                Clone the open-source repo and run{" "}
                <code className="rounded bg-[#f2f1ed] px-1.5 py-0.5 font-mono text-[11px]">
                  npm install &amp;&amp; npm run build:extension
                </code>{" "}
                to generate <code className="font-mono text-[11px]">dist-extension/</code>.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#141413]" />
              <div>
                <span className="font-semibold text-[#141413]">2. Load in Chrome:</span> Open{" "}
                <code className="rounded bg-[#f2f1ed] px-1.5 py-0.5 font-mono text-[11px]">
                  chrome://extensions
                </code>
                , enable <strong>Developer mode</strong>, click <strong>Load unpacked</strong>, and
                select <code className="font-mono text-[11px]">dist-extension</code>.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#141413]" />
              <div>
                <span className="font-semibold text-[#141413]">3. Review anywhere:</span> Click the
                VeilDesk icon in Chrome&apos;s toolbar while viewing any agreement or inbox thread to
                open the Side Panel beside your tab.
              </div>
            </li>
          </ol>
        </div>

        <div className="flex items-center justify-between border-t border-[#ecebe6] px-5 py-3.5">
          <a
            href="https://github.com/lenhihaoseo/veildesk"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141413] hover:underline"
          >
            <Chrome className="h-3.5 w-3.5" />
            View Extension Source on GitHub
            <ExternalLink className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#141413] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#2c2b29]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
