import { describe, expect, it } from "vitest";
import { SAMPLE_DOCUMENTS } from "../data/sampleDocuments";
import {
  buildVaultEntries,
  fallbackHeuristicEntities,
  redactText,
  rehydrateText,
  scanDeterministicEntities,
  verifyZeroLeak,
} from "./privacyVault";

describe("VeilDesk Privacy Vault & Zero-Leak Firewall", () => {
  it("detects emails, SSNs, EINs, API keys, dollar amounts, and bank accounts deterministically", () => {
    const doc = SAMPLE_DOCUMENTS[0].content;
    const hits = scanDeterministicEntities(doc);
    const originals = hits.map((h) => h.original);

    expect(originals).toContain("marcus.vance@meridianhealth.io");
    expect(originals).toContain("542-88-1934");
    expect(originals).toContain("whsec_demo_99482a7c1f0e4b2d8a31f90e7c4412aa");
    expect(originals.some((o) => o.includes("$48,500"))).toBe(true);
    expect(originals.some((o) => o.includes("021000021"))).toBe(true);
  });

  it("redacts and passes Zero-Leak Audit with zero surviving secrets, then reversibly rehydrates", () => {
    const doc = SAMPLE_DOCUMENTS[0].content;
    const det = scanDeterministicEntities(doc);
    const heur = fallbackHeuristicEntities(doc);
    const nanoMock = [
      { original: "Meridian Health Systems LLC", category: "ORG" as const, origin: "ON_DEVICE_NANO" as const },
      { original: "Elena Rostova", category: "PERSON" as const, origin: "ON_DEVICE_NANO" as const },
      { original: "Marcus Vance", category: "PERSON" as const, origin: "ON_DEVICE_NANO" as const },
    ];

    const vault = buildVaultEntries(doc, [...det, ...heur, ...nanoMock]);
    const redacted = redactText(doc, vault);

    const audit = verifyZeroLeak(redacted, vault);
    expect(audit.passed).toBe(true);
    expect(audit.leakedEntries).toHaveLength(0);
    expect(redacted).not.toContain("Elena Rostova");
    expect(redacted).not.toContain("542-88-1934");
    expect(redacted).not.toContain("whsec_demo_99482a7c1f0e4b2d8a31f90e7c4412aa");

    // Simulate cloud reply referencing only redacted placeholders
    const personToken = vault.find((v) => v.original === "Elena Rostova")!.token;
    const orgToken = vault.find((v) => v.original === "Meridian Health Systems LLC")!.token;
    const cloudDraft = `Dear ${orgToken}, on behalf of ${personToken}, we propose capping liability.`;
    const rehydrated = rehydrateText(cloudDraft, vault);

    expect(rehydrated).toBe(
      "Dear Meridian Health Systems LLC, on behalf of Elena Rostova, we propose capping liability."
    );
  });

  it("fails Zero-Leak Audit if a sensitive token still appears in outbound payload", () => {
    const doc = "Contact Alice Nguyen at alice@example.com for SSN 123-45-6789.";
    const vault = buildVaultEntries(doc, [
      ...scanDeterministicEntities(doc),
      { original: "Alice Nguyen", category: "PERSON", origin: "ON_DEVICE_NANO" },
    ]);

    const leakyPayload = "Summarize contract for Alice Nguyen with [EMAIL_1]";
    const audit = verifyZeroLeak(leakyPayload, vault);
    expect(audit.passed).toBe(false);
    expect(audit.leakedEntries.map((e) => e.original)).toContain("Alice Nguyen");
  });
});
