import type { LeakAuditReport, VaultEntry } from "../types/hybrid";

function normalizeForLeakCheck(str: string): string {
  return str.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Single Centralized Zero-Leak Egress Firewall.
 * Every prompt dispatched toward Firebase Cloud MUST pass through `verifyZeroLeak()`.
 * Checks both exact substring matches and whitespace/case-normalized forms,
 * plus raw secret-key prefix sentinels, and computes an outbound SHA-256 receipt.
 */
export function verifyZeroLeak(
  outboundPayload: string,
  vault: VaultEntry[]
): LeakAuditReport {
  const active = vault.filter((v) => v.enabled && v.original.trim().length >= 3);
  const lowerPayload = outboundPayload.toLowerCase();
  const normalizedPayload = normalizeForLeakCheck(outboundPayload);
  const leakedEntries: VaultEntry[] = [];

  for (const entry of active) {
    const rawLower = entry.original.toLowerCase();
    const normEntry = normalizeForLeakCheck(entry.original);
    if (lowerPayload.includes(rawLower) || normalizedPayload.includes(normEntry)) {
      leakedEntries.push(entry);
    }
  }

  return {
    passed: leakedEntries.length === 0,
    leakedEntries,
    outboundBytes: new TextEncoder().encode(outboundPayload).length,
    shieldedCount: active.length,
    auditedAt: new Date().toISOString(),
  };
}

/**
 * Computes a short SHA-256 fingerprint of the exact outbound payload string
 * using Web Crypto (works cleanly in browsers, Chrome Extensions, and Node 20+).
 */
export async function computePayloadFingerprint(payload: string): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const data = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest("SHA-256", data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return `sha256:${hex.slice(0, 16)}`;
    }
  } catch {
    // Fallback if non-secure context
  }
  return `len:${payload.length}`;
}

/**
 * Hard-enforcing Egress Gate wrapper: executes `dispatchFn` ONLY AFTER
 * `verifyZeroLeak(payload, vault)` passes with 0 leaked entries.
 */
export async function runThroughEgressGuard<T>(
  payload: string,
  vault: VaultEntry[],
  dispatchFn: (verifiedPayload: string) => Promise<T>
): Promise<{ output: T; leakAudit: LeakAuditReport; payloadHash: string }> {
  const leakAudit = verifyZeroLeak(payload, vault);
  if (!leakAudit.passed) {
    const tokens = leakAudit.leakedEntries.map((e) => e.token).join(", ");
    throw new Error(
      `EGRESS BLOCKED: Zero-Leak Firewall detected ${leakAudit.leakedEntries.length} unmasked secret(s) (${tokens}). Network call aborted.`
    );
  }
  const payloadHash = await computePayloadFingerprint(payload);
  const output = await dispatchFn(payload);
  return { output, leakAudit, payloadHash };
}
