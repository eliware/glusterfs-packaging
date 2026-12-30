import createRecord from "../src/conductor/write/image/record.mjs";
export default function history(distribution = "debian", id = "deb") {
  const lane = {
    id,
    version: "11.2",
    sourceCommit: "source-sha",
    sourceRef: "v11.2",
    channel: "stable",
  };
  const result = {
    distribution,
    version: lane.version,
    image: "ghcr.io/eliware/" + distribution + "-gluster:11.2",
    digest: "sha256:" + "a".repeat(64),
    source_commit: lane.sourceCommit,
    source_ref: lane.sourceRef,
    run_id: "run-1",
    package_candidate: id + "-11.2",
    package_provenance: "https://repo/provenance/package.json",
    packaging_commit: "c".repeat(40),
    base_image: "debian:12-slim",
    base_image_digest: "sha256:" + "b".repeat(64),
    container_validation: { run_id: "run-1", checks: {}, distributions: [] },
  };
  const provenance = "/metadata/" + distribution + "/provenance.json";
  const checkpoint = {
    status: "published",
    distribution,
    provenance,
    result,
    source_commit: lane.sourceCommit,
    package_candidate: result.package_candidate,
    base_image: result.base_image,
    base_image_digest: result.base_image_digest,
  };
  const proof = createRecord({
    lane,
    imageResult: result,
    distribution,
    packageProvenanceUrl: result.package_provenance,
    runId: result.run_id,
  });
  const record = {
    source: { commit: lane.sourceCommit },
    image: {
      digest: result.digest,
      reference: result.image,
      distribution,
      package_candidate: result.package_candidate,
      provenance: { url: provenance },
      package_provenance: { url: result.package_provenance },
      base_image: result.base_image,
      base: { digest: result.base_image_digest },
    },
  };
  return {
    lane,
    distribution,
    checkpoint,
    proof,
    imageResult: result,
    catalog: { images: [record] },
    failures: [],
  };
}
