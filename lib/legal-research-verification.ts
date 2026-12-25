import { getProvisionSnapshots } from "@/lib/legal-provision-snapshots";
import { getLegalReferences, type Jurisdiction, LEGAL_SOURCE_CATALOG_VERSION } from "@/lib/legal-sources";

export type LegalResearchVerification = {
  findingId: string;
  catalogVersion: string;
  status: "metadata-only-no-law-text" | "curated-summary-snapshot" | "abstained-no-curated-reference" | "abstained-jurisdiction-unknown";
  sourceTextRetrieved: false;
  legalClaimVerified: false;
  snapshotAvailable: boolean;
  snapshotHash: string | null;
  territorialCaveat: string | null;
  reason: string;
};

/**
 * Current registry items are source leads and curated summary snapshots, not
 * verbatim retrieved statutory passages. This gate explicitly prevents
 * downstream code from treating a linked law as a verified legal conclusion.
 */
export function getLegalResearchVerification(jurisdiction: Jurisdiction, findingIds: string[]): LegalResearchVerification[] {
  const references = getLegalReferences(jurisdiction, findingIds);
  const unknownJurisdiction = jurisdiction === "I’m not sure";
  return references.map((item) => {
    const snapshot = unknownJurisdiction ? undefined : getProvisionSnapshots(jurisdiction, item.findingId)[0];
    return {
      findingId: item.findingId,
      catalogVersion: LEGAL_SOURCE_CATALOG_VERSION,
      status: unknownJurisdiction
        ? "abstained-jurisdiction-unknown"
        : snapshot
          ? "curated-summary-snapshot"
          : item.references.length
            ? "metadata-only-no-law-text"
            : "abstained-no-curated-reference",
      sourceTextRetrieved: false,
      legalClaimVerified: false,
      snapshotAvailable: Boolean(snapshot),
      snapshotHash: snapshot?.sha256 ?? null,
      territorialCaveat: snapshot?.territorialCaveat ?? null,
      reason: unknownJurisdiction
        ? "Jurisdiction is unknown; no legal conclusion can be checked."
        : snapshot
          ? "A SHA-256-hashed curated summary snapshot is available for research context, but verbatim official statute text was not retrieved; legal applicability remains unverified."
          : item.references.length
            ? "A curated source link exists, but its provision text was not retrieved into this system; legal applicability was not assessed."
            : "No verified topic-specific source is connected for this finding and jurisdiction; abstain from a legal conclusion.",
    };
  });
}
