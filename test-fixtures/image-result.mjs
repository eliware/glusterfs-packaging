import createImageBuildRecord from "./image-build-record.mjs";
import expectedImageLabels from "../src/conductor/image/expected-labels.mjs";

const targetIds = {
  "centos-stream": "centos-stream-10",
  rocky: "rocky-10",
  alma: "almalinux-10",
  oracle: "oracle-linux-10",
  debian: "debian-bookworm",
  ubuntu: "ubuntu-noble",
};

export default function createImageResult({
  lane,
  distribution,
  repositoryName,
  runId = "1234567890123",
  requestId = "1234567890124",
  attempt = 2,
  digest = `sha256:${"a".repeat(64)}`,
  provider = "buildkit",
}) {
  const sourceCommit = lane.sourceCommit || "b".repeat(40);
  const image = `ghcr.io/eliware/${repositoryName}:${lane.version}`;
  const fields = {
    version: lane.version,
    image,
    digest,
    request_id: requestId,
    attempt,
    distribution,
    source_commit: sourceCommit,
    source_ref: "main",
    packaging_commit: "c".repeat(40),
    base_image: "debian:12",
    base_image_digest: `sha256:${"c".repeat(64)}`,
    package_candidate: `${lane.id}-${lane.version}`,
    package_provenance: "package-proof.json",
    rpm_repo_url: "",
    deb_repo_url: "https://repo.invalid/debian",
    rpm_metadata_sha256: "",
  };
  const identity = {
    run_id: runId,
    lane: lane.id,
    request_id: requestId,
    attempt,
    distribution,
    stage: "smoke-3",
    source_commit: sourceCommit,
    candidate_digest: digest,
  };
  const labelLane = {
    ...lane,
    format:
      lane.format ||
      (["centos-stream", "rocky", "alma", "oracle"].includes(distribution) ? "rpm" : "deb"),
  };
  const imageLabelProof = {
    status: "passed",
    digest,
    fields: Object.keys(expectedImageLabels({ lane: labelLane, distribution, fields })),
    values: expectedImageLabels({ lane: labelLane, distribution, fields }),
  };
  return {
    ...fields,
    run_id: runId,
    container_validation: {
      run_id: runId,
      checks: {
        install: { status: "passed" },
        cli_available: { status: "passed" },
        volume_create_mount: { status: "passed" },
        file_lifecycle: { status: "passed" },
        volume_unmount_delete: { status: "passed" },
        service_shutdown: { status: "passed" },
        image_labels: imageLabelProof,
      },
      distributions: [{ id: targetIds[distribution], container_core: { status: "passed" } }],
      smoke_job_result: {
        ...identity,
        checks: { image_labels: imageLabelProof },
      },
      smoke_identity: identity,
    },
    ...(provider
      ? {
          build: createImageBuildRecord({
            lane: { ...lane, format: lane.format || "deb" },
            distribution,
            result: {
              ...fields,
              source_ref: "main",
              packaging_commit: "c".repeat(40),
            },
            changes: { provider },
          }),
        }
      : {}),
  };
}
