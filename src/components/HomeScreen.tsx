import { useState } from "react";
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  FileUp,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { SampleDocument } from "../types/hybrid";

interface HomeScreenProps {
  samples: SampleDocument[];
  parsingStatus: string | null;
  onStartWithText: (text: string) => void;
  onStartWithFile: (file: File) => void;
  onStartWithSample: (sample: SampleDocument) => void;
  onTriggerUpload: () => void;
}

const EXAMPLE_CARDS: Record<
  string,
  { label: string; tag: string; hook: string }
> = {
  "freelance-nda-trap": {
    label: "Freelance NDA",
    tag: "Legal",
    hook: "$48.5k contract with hidden IP grab & 36-month non-compete",
  },
  "clinical-discharge-summary": {
    label: "Hospital Discharge",
    tag: "Medical",
    hook: "Patient summary with Warfarin + Ibuprofen bleeding risk",
  },
  "internal-security-payroll": {
    label: "Incident & SLA Memo",
    tag: "Finance",
    hook: "Leaked credentials & 25% enterprise SLA penalty cliff",
  },
};

export function HomeScreen({
  samples,
  parsingStatus,
  onStartWithText,
  onStartWithFile,
  onStartWithSample,
  onTriggerUpload,
}: HomeScreenProps) {
  const [draftText, setDraftText] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onStartWithFile(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    onStartWithText(draftText.trim());
  };

  return (
    <main className="mx-auto flex w-full max-w-[820px] flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
      {/* Calm, plain-English hero */}
      <div className="text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e4df] bg-white px-3 py-1 text-[11px] font-medium text-[#5c5b57] shadow-2xs">
          <Lock className="h-3 w-3 text-[#166534]" />
          <span>Private details stay on your device &middot; Never sent raw to cloud AI</span>
        </div>

        <h1 className="font-editorial mt-4 text-3xl font-normal tracking-tight text-[#141413] sm:text-[40px] sm:leading-[1.15]">
          Review contracts and private files without leaking secrets.
        </h1>

        <p className="mx-auto mt-3 max-w-[600px] text-sm leading-relaxed text-[#5c5b57]">
          Drop a PDF, Word, Excel, or photo—or paste text below. VeilDesk hides names, salaries,
          IDs, and keys locally first, then catches risky clauses and drafts your reply.
        </p>
      </div>

      {/* Single Focused Drop / Paste Card */}
      <form
        onSubmit={handleSubmit}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative mt-7 overflow-hidden rounded-2xl border bg-white shadow-[0_2px_10px_rgba(20,20,19,0.05)] transition ${
          isDragging
            ? "border-[#166534] ring-2 ring-[#bbf7d0]"
            : "border-[#e5e4df] focus-within:border-[#a8a59e]"
        }`}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#f7f6f3]/95 backdrop-blur-[1px]">
            <FileUp className="h-7 w-7 text-[#166534]" />
            <div className="mt-2 text-sm font-semibold text-[#141413]">
              Drop file to extract &amp; review safely
            </div>
            <div className="mt-0.5 text-xs text-[#5c5b57]">
              PDF, Word (.docx), Excel (.xlsx), Image scan, or Text
            </div>
          </div>
        )}

        {parsingStatus && (
          <div className="flex items-center gap-2.5 border-b border-[#ecebe6] bg-[#f4f9f6] px-5 py-2.5 text-xs text-[#166534]">
            <div className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-[#166534] border-t-transparent" />
            <span>{parsingStatus}</span>
          </div>
        )}

        <div className="p-4 sm:p-5">
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            rows={5}
            spellCheck={false}
            aria-label="Paste text or drop a document"
            placeholder="Paste a contract, NDA, medical summary, or drag & drop any PDF, Word, Excel, or photo scan here..."
            className="font-editorial w-full resize-none bg-transparent text-[14.5px] leading-relaxed text-[#141413] placeholder-[#9c9a92] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ecebe6] bg-[#faf9f6] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTriggerUpload}
              disabled={Boolean(parsingStatus)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcdad4] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] transition hover:bg-[#f2f1ed] disabled:opacity-50"
            >
              <FileUp className="h-3.5 w-3.5 text-[#5c5b57]" />
              Choose File
            </button>
            <div className="hidden items-center gap-2 text-[11px] text-[#7c7a74] sm:flex">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3 w-3" /> PDF / Word
              </span>
              <span>&middot;</span>
              <span className="inline-flex items-center gap-1">
                <FileSpreadsheet className="h-3 w-3" /> Excel
              </span>
              <span>&middot;</span>
              <span className="inline-flex items-center gap-1">
                <ImageIcon className="h-3 w-3" /> Photo OCR
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={!draftText.trim() || Boolean(parsingStatus)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#2c2b29] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Review Safely
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>

      {/* 1-Click Examples */}
      <div className="mt-7">
        <div className="mb-3 flex items-center justify-between text-xs text-[#6f6e69]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#3f3e3b]">
            <Sparkles className="h-3.5 w-3.5 text-[#166534]" />
            Or try an instant example in 1 click
          </span>
          <span className="hidden items-center gap-1 text-[11px] text-[#7c7a74] sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-[#166534]" />
            Zero-leak verified before AI runs
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {samples.map((sample) => {
            const meta = EXAMPLE_CARDS[sample.id] || {
              label: sample.title,
              tag: sample.badge,
              hook: sample.subtitle,
            };
            return (
              <button
                key={sample.id}
                type="button"
                disabled={Boolean(parsingStatus)}
                onClick={() => onStartWithSample(sample)}
                className="group flex flex-col justify-between rounded-xl border border-[#e5e4df] bg-white p-4 text-left transition hover:border-[#141413]/40 hover:shadow-[0_2px_8px_rgba(20,20,19,0.06)] disabled:opacity-50"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#141413]">
                      {meta.label}
                    </span>
                    <span className="rounded bg-[#f2f1ed] px-1.5 py-0.5 text-[10px] font-medium text-[#5c5b57]">
                      {meta.tag}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6f6e69]">{meta.hook}</p>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[#166534] group-hover:underline">
                  Run safe review
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}
