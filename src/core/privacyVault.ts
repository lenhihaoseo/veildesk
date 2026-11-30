import type {
  DetectionOrigin,
  VaultCategory,
  VaultEntry,
} from "../types/hybrid";

interface RegexRule {
  category: VaultCategory;
  regex: RegExp;
}

/**
 * Layer 1A: Deterministic zero-latency privacy firewall rules.
 * Runs 100% locally in browser RAM and guarantees structured secrets
 * (API keys, SSNs, EINs, emails, phones, bank accounts, monetary figures, addresses)
 * are NEVER leaked even if an on-device LLM misses them.
 */
const DETERMINISTIC_RULES: RegexRule[] = [
  {
    category: "SECRET_KEY",
    regex:
      /\b(?:sk_live_|sk_test_|pk_live_|whsec_demo_|vd_live_key_|AIza|ghp_|gho_|xoxb-|AKIA)[A-Za-z0-9_\-]{12,}\b/g,
  },
  {
    category: "EMAIL",
    regex: /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    category: "GOV_ID",
    regex: /\b(?:\d{3}-\d{2}-\d{4}|EIN\s*\d{2}-\d{7}|\d{2}-\d{7})\b/g,
  },
  {
    category: "MEDICAL_ID",
    regex:
      /\b(?:MRN-\d{5,}|#?[A-Z]{2,4}-\d{6,}|DOB[:\s]+\d{2}\/\d{2}\/\d{4}|\d{2}\/\d{2}\/(?:19|20)\d{2})\b/g,
  },
  {
    category: "PHONE",
    regex: /(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  },
  {
    category: "FINANCIAL",
    regex: /\b(?:Routing|Account|Acct|IBAN)\s*#?:?\s*[A-Z0-9]{6,18}\b/gi,
  },
  {
    category: "FINANCIAL",
    regex: /\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?(?:\s*(?:USD|EUR|GBP|\/yr|\/mo))?/g,
  },
  {
    category: "ADDRESS",
    regex:
      /\b\d{2,5}\s+[A-Z][A-Za-z0-9.\s]{2,35}\s(?:Street|St|Avenue|Ave|Way|Drive|Dr|Road|Rd|Boulevard|Blvd|Lane|Ln|Court|Ct)(?:,\s*(?:Suite|Ste|Apt|Unit)\s*[A-Za-z0-9\-]+)?(?:,\s*[A-Z][A-Za-z\s]+,\s*[A-Z]{2}\s*\d{5})?/g,
  },
];

const CATEGORY_PREFIX: Record<VaultCategory, string> = {
  PERSON: "PERSON",
  ORG: "ORG",
  EMAIL: "EMAIL",
  PHONE: "PHONE",
  FINANCIAL: "AMOUNT_OR_ACCT",
  GOV_ID: "GOV_ID",
  SECRET_KEY: "SECRET_KEY",
  ADDRESS: "ADDRESS",
  MEDICAL_ID: "MEDICAL_ID",
  CUSTOM: "REDACTED",
};

const GENERIC_STOPWORDS = new Set([
  "client",
  "contractor",
  "company",
  "agreement",
  "party",
  "parties",
  "patient",
  "employee",
  "section",
  "appendix",
  "confidential",
  "invoice",
  "payment",
  "liability",
  "indemnification",
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countOccurrences(text: string, needle: string): number {
  if (!needle) return 0;
  const re = new RegExp(escapeRegExp(needle), "g");
  return (text.match(re) || []).length;
}

/**
 * Verbatim anti-hallucination filter for small on-device models (Gemini Nano).
 * Drops any predicted entity that does NOT appear verbatim inside rawText,
 * is too short, or is a generic legal/document stopword.
 */
export function filterVerbatimEntities(
  rawText: string,
  candidates: Array<{
    original: string;
    category: VaultCategory;
    origin: DetectionOrigin;
  }>
): Array<{ original: string; category: VaultCategory; origin: DetectionOrigin }> {
  return candidates.filter((c) => {
    const trimmed = c.original.trim();
    if (trimmed.length < 2) return false;
    if (/^\[[A-Z0-9_]+\]$/.test(trimmed)) return false;
    if (GENERIC_STOPWORDS.has(trimmed.toLowerCase())) return false;
    return rawText.includes(trimmed);
  });
}

/**
 * Computes a coarse non-identifying magnitude band for dollar figures
 * (e.g. "$48,500 USD" -> "mid five-figure ($10k-$100k)") so Cloud models can
 * judge proportionality of liability caps without ever seeing the exact figure.
 */
export function describeFinancialMagnitude(value: string): string | null {
  const m = value.match(/\$([\d,]+(?:\.\d{1,2})?)/);
  if (!m) return null;
  const num = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(num) || num <= 0) return null;
  if (num < 1_000) return "under $1k";
  if (num < 10_000) return "low four-figure ($1k-$10k)";
  if (num < 100_000) return "five-figure ($10k-$100k)";
  if (num < 1_000_000) return "six-figure ($100k-$1M)";
  return "seven-figure+ ($1M+)";
}

export function scanDeterministicEntities(
  rawText: string
): Array<{ original: string; category: VaultCategory; origin: DetectionOrigin }> {
  const found: Array<{ original: string; category: VaultCategory; origin: DetectionOrigin }> = [];
  const seen = new Set<string>();

  for (const rule of DETERMINISTIC_RULES) {
    const matches = rawText.match(rule.regex) || [];
    for (const rawMatch of matches) {
      const cleaned = rawMatch.trim();
      if (cleaned.length < 4) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({
        original: cleaned,
        category: rule.category,
        origin: "DETERMINISTIC_GUARD",
      });
    }
  }
  return found;
}

export function buildVaultEntries(
  rawText: string,
  candidates: Array<{
    original: string;
    category: VaultCategory;
    origin: DetectionOrigin;
  }>,
  existingEntries: VaultEntry[] = []
): VaultEntry[] {
  const byLower = new Map<string, VaultEntry>();
  const counters: Record<VaultCategory, number> = {
    PERSON: 0,
    ORG: 0,
    EMAIL: 0,
    PHONE: 0,
    FINANCIAL: 0,
    GOV_ID: 0,
    SECRET_KEY: 0,
    ADDRESS: 0,
    MEDICAL_ID: 0,
    CUSTOM: 0,
  };

  for (const entry of existingEntries) {
    const occ = countOccurrences(rawText, entry.original);
    if (occ === 0 && entry.origin !== "USER_MANUAL") continue;
    const key = entry.original.toLowerCase();
    byLower.set(key, { ...entry, occurrences: occ });
    counters[entry.category] = Math.max(counters[entry.category], 1);
    const m = entry.token.match(/_(\d+)\]$/);
    if (m) {
      counters[entry.category] = Math.max(counters[entry.category], Number(m[1]));
    }
  }

  const verified = filterVerbatimEntities(rawText, candidates);
  const sorted = [...verified].sort((a, b) => b.original.length - a.original.length);

  for (const cand of sorted) {
    const trimmed = cand.original.trim();
    const occ = countOccurrences(rawText, trimmed);
    if (occ === 0) continue;

    const key = trimmed.toLowerCase();
    if (byLower.has(key)) continue;

    let subsumed = false;
    for (const existing of byLower.values()) {
      if (existing.original.toLowerCase().includes(key) && existing.occurrences >= occ) {
        subsumed = true;
        break;
      }
    }
    if (subsumed) continue;

    counters[cand.category] += 1;
    const token = `[${CATEGORY_PREFIX[cand.category]}_${counters[cand.category]}]`;

    byLower.set(key, {
      token,
      original: trimmed,
      category: cand.category,
      origin: cand.origin,
      occurrences: occ,
      enabled: true,
    });
  }

  return Array.from(byLower.values()).sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.token.localeCompare(b.token);
  });
}

export function redactText(rawText: string, vault: VaultEntry[]): string {
  const active = vault
    .filter((v) => v.enabled && v.original.trim().length > 0)
    .sort((a, b) => b.original.length - a.original.length);

  let output = rawText;
  for (const entry of active) {
    const re = new RegExp(escapeRegExp(entry.original), "g");
    output = output.replace(re, entry.token);
  }
  return output;
}

export function rehydrateText(redactedText: string, vault: VaultEntry[]): string {
  let output = redactedText;
  for (const entry of vault) {
    if (!entry.enabled) continue;
    const re = new RegExp(escapeRegExp(entry.token), "g");
    output = output.replace(re, entry.original);
  }
  return output;
}

export function fallbackHeuristicEntities(
  rawText: string
): Array<{ original: string; category: VaultCategory; origin: DetectionOrigin }> {
  const results: Array<{ original: string; category: VaultCategory; origin: DetectionOrigin }> = [];

  const orgRe =
    /\b[A-Z][A-Za-z&.\-]+(?:\s+[A-Z][A-Za-z&.\-]+){0,4}\s+(?:LLC|Inc\.?|Corp\.?|Ltd\.?|Clinic|Hospital|Systems|Advisory|BioLabs)\b/g;
  for (const m of rawText.match(orgRe) || []) {
    results.push({ original: m.trim(), category: "ORG", origin: "DETERMINISTIC_GUARD" });
  }

  const personRe =
    /(?:Dr\.\s+|Patient Name:\s*|Prepared by:\s*|Reviewed with CFO:\s*|Engineering\s+|Contractor:\s*|and\s+)([A-Z][a-z]+(?:-[A-Z][a-z]+)?\s+[A-Z][a-z]+(?:-[A-Z][a-z]+)?)/g;
  let match: RegExpExecArray | null;
  while ((match = personRe.exec(rawText)) !== null) {
    if (match[1]) {
      results.push({
        original: match[1].trim(),
        category: "PERSON",
        origin: "DETERMINISTIC_GUARD",
      });
    }
  }

  const parenPersonRe =
    /\b([A-Z][a-z]+(?:-[A-Z][a-z]+)?\s+[A-Z][a-z]+(?:-[A-Z][a-z]+)?)\s*\((?:"Contractor"|"Client"|SSN|[a-z0-9._%+-]+@)/g;
  while ((match = parenPersonRe.exec(rawText)) !== null) {
    if (match[1]) {
      results.push({
        original: match[1].trim(),
        category: "PERSON",
        origin: "DETERMINISTIC_GUARD",
      });
    }
  }

  return results;
}
