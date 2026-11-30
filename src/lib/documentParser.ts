import { getGenerativeModel, InferenceMode } from "firebase/ai";
import { getFirebaseAIContext } from "./firebaseConfig";

export interface ParsedDocumentResult {
  text: string;
  formatLabel: string;
  methodLabel: string;
  pageCount?: number;
  truncated: boolean;
}

const MAX_EXTRACTED_CHARS = 18000;

export const SUPPORTED_FILE_ACCEPT =
  ".pdf,.docx,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp,.bmp,.txt,.md,.json,.log";

function fileToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      const comma = res.indexOf(",");
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error("Could not read image data locally."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Attempt 100% local multimodal transcription via Chrome Gemini Nano (`ONLY_ON_DEVICE`).
 * Never falls back to Cloud — raw contract/medical photos NEVER leave the browser.
 */
async function tryOnDeviceMultimodalImageOcr(
  imageBlob: Blob,
  mimeType: string
): Promise<string | null> {
  try {
    const { ai } = getFirebaseAIContext();
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          expectedInputs: [
            { type: "image" },
            { type: "text", languages: ["en"] },
          ],
          expectedOutputs: [{ type: "text", languages: ["en"] }],
        },
      },
    });

    const base64 = await fileToBase64(imageBlob);
    const result = await model.generateContent([
      {
        type: "inlineData",
        inlineData: {
          mimeType: mimeType || "image/png",
          data: base64,
        },
      },
      {
        type: "text",
        text: "Transcribe ALL visible text in this document image accurately and verbatim. Preserve headings, numbers, names, emails, dates, and monetary amounts. Output plain text only without commentary.",
      },
    ]);
    const text = result.response.text().trim();
    return text.length >= 12 ? text : null;
  } catch {
    return null;
  }
}

/**
 * 100% Local WebAssembly OCR fallback via Tesseract.js (runs strictly inside browser RAM).
 */
async function runLocalTesseractOcr(
  imageSource: Blob | HTMLCanvasElement,
  onProgress?: (status: string) => void
): Promise<string> {
  onProgress?.("Loading local WebAssembly OCR engine (0 bytes uploaded)...");
  const Tesseract = await import("tesseract.js");
  const { data } = await Tesseract.recognize(imageSource, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(`Running local OCR on device: ${Math.round(m.progress * 100)}%`);
      }
    },
  });
  return (data.text || "").trim();
}

async function parsePdfLocally(
  file: File,
  onProgress?: (status: string) => void
): Promise<ParsedDocumentResult> {
  onProgress?.("Loading local PDF engine...");
  const pdfjs = await import("pdfjs-dist");
  const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const maxPages = Math.min(pdf.numPages, 25);
  const pages: string[] = [];

  for (let p = 1; p <= maxPages; p++) {
    onProgress?.(`Extracting PDF locally (page ${p}/${maxPages})...`);
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = "";
    let lastY: number | null = null;

    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && item.str && !currentLine.endsWith(" ") ? " " : "") + item.str;
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pages.push(lines.join("\n"));
  }

  let combined = pages.join("\n\n").trim();
  let methodLabel = `Local PDF.js (${pdf.numPages} page${pdf.numPages > 1 ? "s" : ""})`;

  // Handle scanned image-only PDFs automatically by rendering up to 2 pages locally to Canvas + OCR!
  if (combined.length < 30 && typeof document !== "undefined") {
    onProgress?.("Scanned PDF detected — running local on-device OCR (0 bytes uploaded)...");
    const ocrPages = Math.min(pdf.numPages, 2);
    const scannedParts: string[] = [];

    for (let p = 1; p <= ocrPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );
      let pageText: string | null = null;
      if (blob) {
        pageText = await tryOnDeviceMultimodalImageOcr(blob, "image/png");
      }
      if (pageText) {
        methodLabel = "Scanned PDF · On-Device Gemini Nano Vision";
      } else {
        pageText = await runLocalTesseractOcr(canvas, onProgress);
        methodLabel = "Scanned PDF · Local WASM OCR";
      }
      if (pageText) scannedParts.push(pageText);
    }
    combined = scannedParts.join("\n\n").trim();
  }

  if (!combined) {
    throw new Error("No readable text found inside this PDF.");
  }

  const truncated = combined.length > MAX_EXTRACTED_CHARS;
  return {
    text: combined.slice(0, MAX_EXTRACTED_CHARS),
    formatLabel: "PDF",
    methodLabel,
    pageCount: pdf.numPages,
    truncated,
  };
}

async function parseDocxLocally(
  file: File,
  onProgress?: (status: string) => void
): Promise<ParsedDocumentResult> {
  onProgress?.("Extracting Word (.docx) locally in browser...");
  const mammoth = await import("mammoth");
  const buffer = await file.arrayBuffer();
  const res = await mammoth.extractRawText({ arrayBuffer: buffer });
  const text = (res.value || "").trim();
  if (!text) {
    throw new Error("This Word document appears to be empty.");
  }
  const truncated = text.length > MAX_EXTRACTED_CHARS;
  return {
    text: text.slice(0, MAX_EXTRACTED_CHARS),
    formatLabel: "Word (.docx)",
    methodLabel: "Local Mammoth.js",
    truncated,
  };
}

export async function parseSpreadsheetBufferLocally(
  buffer: ArrayBuffer | Uint8Array,
  ext: string
): Promise<ParsedDocumentResult> {
  const XLSX = await import("xlsx");
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const workbook = XLSX.read(bytes, { type: "array" });
  const sections: string[] = [];

  for (const sheetName of workbook.SheetNames.slice(0, 6)) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
    if (!csv) continue;
    const rows = csv.split(/\r?\n/).slice(0, 120);
    sections.push(`=== SHEET: ${sheetName} ===\n${rows.join("\n")}`);
  }

  const combined = sections.join("\n\n").trim();
  if (!combined) {
    throw new Error("This spreadsheet contains no readable cells.");
  }
  const truncated = combined.length > MAX_EXTRACTED_CHARS;
  return {
    text: combined.slice(0, MAX_EXTRACTED_CHARS),
    formatLabel: ext === "csv" ? "CSV" : "Excel",
    methodLabel: `Local SheetJS (${workbook.SheetNames.length} sheet${workbook.SheetNames.length > 1 ? "s" : ""})`,
    truncated,
  };
}

async function parseImageLocally(
  file: File,
  onProgress?: (status: string) => void
): Promise<ParsedDocumentResult> {
  onProgress?.("Checking On-Device Gemini Nano Vision (ONLY_ON_DEVICE, 0 bytes uploaded)...");
  const nanoText = await tryOnDeviceMultimodalImageOcr(file, file.type || "image/png");
  if (nanoText) {
    const truncated = nanoText.length > MAX_EXTRACTED_CHARS;
    return {
      text: nanoText.slice(0, MAX_EXTRACTED_CHARS),
      formatLabel: "Image",
      methodLabel: "On-Device Gemini Nano Vision (ONLY_ON_DEVICE)",
      truncated,
    };
  }

  const ocrText = await runLocalTesseractOcr(file, onProgress);
  if (!ocrText) {
    throw new Error(
      "Could not read clear text from this image. Try a sharper scan or higher-contrast photo."
    );
  }
  const truncated = ocrText.length > MAX_EXTRACTED_CHARS;
  return {
    text: ocrText.slice(0, MAX_EXTRACTED_CHARS),
    formatLabel: "Image",
    methodLabel: "Local WASM OCR (Tesseract.js · 0 bytes uploaded)",
    truncated,
  };
}

/**
 * Parse PDF, Word (.docx), Excel (.xlsx/.xls/.csv), Image (.png/.jpg/.webp),
 * or plain text strictly inside the user's local browser RAM.
 */
export async function parseDocumentFileLocally(
  file: File,
  onProgress?: (status: string) => void
): Promise<ParsedDocumentResult> {
  const nameLower = file.name.toLowerCase();
  const ext = nameLower.includes(".") ? nameLower.split(".").pop() || "" : "";

  if (ext === "pdf" || file.type === "application/pdf") {
    return parsePdfLocally(file, onProgress);
  }
  if (
    ext === "docx" ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return parseDocxLocally(file, onProgress);
  }
  if (ext === "doc") {
    throw new Error(
      "Legacy binary .doc format is not supported directly in browsers. Please save as .docx or .pdf and upload again."
    );
  }
  if (
    ext === "xlsx" ||
    ext === "xls" ||
    ext === "csv" ||
    file.type.includes("spreadsheet") ||
    file.type.includes("excel")
  ) {
    onProgress?.("Extracting spreadsheet locally in browser...");
    const buf = await file.arrayBuffer();
    return parseSpreadsheetBufferLocally(buf, ext);
  }
  if (
    file.type.startsWith("image/") ||
    ["png", "jpg", "jpeg", "webp", "bmp"].includes(ext)
  ) {
    return parseImageLocally(file, onProgress);
  }

  // Plain text / markdown / json / log
  onProgress?.("Reading text file locally...");
  const text = (await file.text()).trim();
  if (!text) {
    throw new Error("The uploaded file is empty.");
  }
  const truncated = text.length > MAX_EXTRACTED_CHARS;
  return {
    text: text.slice(0, MAX_EXTRACTED_CHARS),
    formatLabel: ext ? ext.toUpperCase() : "Text",
    methodLabel: "Local FileReader",
    truncated,
  };
}
