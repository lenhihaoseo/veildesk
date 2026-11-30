import { describe, expect, it, vi } from "vitest";
import { SAMPLE_DOCUMENTS } from "../data/sampleDocuments";
import { runThroughEgressGuard, verifyZeroLeak } from "./egressGuard";
import {
  buildVaultEntries,
  describeFinancialMagnitude,
  fallbackHeuristicEntities,
  filterVerbatimEntities,
  redactText,
  rehydrateText,
  scanDeterministicEntities,
} from "./privacyVault";

describe("VeilDesk Core SDK: Egress Guard, Canary & Verbatim Tests", () => {
  it("drops hallucinated entities from Nano that do not appear verbatim in source text", () => {
    const raw = "Agreement between Meridian Health Systems LLC and Elena Rostova.";
    const filtered = filterVerbatimEntities(raw, [
      { original: "Meridian Health Systems LLC", category: "ORG", origin: "ON_DEVICE_NANO" },
      { original: "Hallucinated Corp Inc", category: "ORG", origin: "ON_DEVICE_NANO" },
      { original: "Client", category: "ORG", origin: "ON_DEVICE_NANO" },
      { original: "Elena Rostova", category: "PERSON", origin: "ON_DEVICE_NANO" },
    ]);
    expect(filtered.map((e) => e.original)).toEqual([
      "Meridian Health Systems LLC",
      "Elena Rostova",
    ]);
  });

  it("computes coarse magnitude bands without exposing exact amounts", () => {
    expect(describeFinancialMagnitude("$48,500 USD")).toBe("five-figure ($10k-$100k)");
    expect(describeFinancialMagnitude("$240,000/yr")).toBe("six-figure ($100k-$1M)");
    expect(describeFinancialMagnitude("$6,420.00")).toBe("low four-figure ($1k-$10k)");
  });

  it("blocks egress dispatch if a canary secret leaks with altered casing or extra whitespace", async () => {
    const canaryDoc =
      "Confidential memo for Project Obsidian Wolf. Contact Sarah   Connor at sarah@skynet.test, SSN 999-12-3456.";
    const vault = buildVaultEntries(canaryDoc, [
      ...scanDeterministicEntities(canaryDoc),
      { original: "Project Obsidian Wolf", category: "CUSTOM", origin: "USER_MANUAL" },
      { original: "Sarah   Connor", category: "PERSON", origin: "ON_DEVICE_NANO" },
    ]);

    const spyDispatch = vi.fn(async () => "SHOULD_NEVER_RUN");

    // Case-changed & whitespace-collapsed canary leak attempt
    const leakyPayload = "Please audit contract for project obsidian wolf and sarah connor";
    await expect(
      runThroughEgressGuard(leakyPayload, vault, spyDispatch)
    ).rejects.toThrow(/EGRESS BLOCKED/);
    expect(spyDispatch).not.toHaveBeenCalled();
  });

  it("allows verified redacted payload through Egress Guard with SHA-256 fingerprint and lossless rehydration", async () => {
    const doc = SAMPLE_DOCUMENTS[0].content;
    const vault = buildVaultEntries(doc, [
      ...scanDeterministicEntities(doc),
      ...fallbackHeuristicEntities(doc),
    ]);
    const redacted = redactText(doc, vault);
    const audit = verifyZeroLeak(redacted, vault);
    expect(audit.passed).toBe(true);

    const spyDispatch = vi.fn(async (safeText: string) => `Reviewed ${safeText.length} chars`);
    const res = await runThroughEgressGuard(redacted, vault, spyDispatch);
    expect(spyDispatch).toHaveBeenCalledTimes(1);
    expect(res.payloadHash).toMatch(/^sha256:[0-9a-f]{16}$/);

    const elenaToken = vault.find((v) => v.original === "Elena Rostova")!.token;
    expect(rehydrateText(`Reply to ${elenaToken}`, vault)).toBe("Reply to Elena Rostova");
  });
});
