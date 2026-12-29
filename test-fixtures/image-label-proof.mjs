import expectedImageLabels from "../src/conductor/image/expected-labels.mjs";

export default function createImageLabelProof({ digest, commit, packagingCommit }) {
  const values = expectedImageLabels({
    lane: { id: "lane1", format: "deb" },
    distribution: "debian",
    fields: {
      version: "11.2",
      packaging_commit: packagingCommit,
      base_image_digest: `sha256:${"d".repeat(64)}`,
      base_image: "base",
      source_ref: "main",
      source_commit: commit,
      package_candidate: "p1",
      package_provenance: "package-prov",
      deb_repo_url: "https://repo/deb",
    },
  });
  return { status: "passed", digest, fields: Object.keys(values), values };
}
