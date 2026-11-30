// Thin compatibility re-export from unified Core SDK (`src/core/`)
export {
  buildVaultEntries,
  describeFinancialMagnitude,
  fallbackHeuristicEntities,
  filterVerbatimEntities,
  redactText,
  rehydrateText,
  scanDeterministicEntities,
} from "../core/privacyVault";
export {
  computePayloadFingerprint,
  runThroughEgressGuard,
  verifyZeroLeak,
} from "../core/egressGuard";
