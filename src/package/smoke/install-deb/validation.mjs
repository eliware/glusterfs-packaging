export default function createDebSmokeValidation() {
  const targets = {
    "debian-bookworm": { label: "Debian 12 (bookworm)", image: "debian:12-slim" },
    "ubuntu-noble": { label: "Ubuntu 24.04 (noble)", image: "ubuntu:24.04" },
  };

  function createValidation({ conductorRunId, result, status, generated }) {
    const checks = Object.fromEntries(
      [
        "install",
        "service_start",
        "volume_create_mount",
        "file_lifecycle",
        "volume_unmount_delete",
        "service_shutdown",
      ].map((name) => [name, { status }]),
    );
    return {
      run_id: conductorRunId,
      generated: generated || new Date().toISOString(),
      package_format: "deb",
      repository_integrity: {
        status: "not-tested",
        detail: "verified by the conductor after publication",
      },
      provenance_verification: {
        status: "not-tested",
        detail: "generated and verified by the conductor after publication",
      },
      checks,
      distributions: [result],
    };
  }

  return { createValidation, targets };
}
