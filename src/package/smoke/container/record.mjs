import writePackageSmokeValidation from "../validation.mjs";

export default async function recordContainerSmokeResult({
  runId,
  resultFile,
  distribution,
  label,
  status,
  detail,
  repositoryDetail,
  provenanceDetail,
  smokeValidation,
  generated,
  write,
}) {
  return writePackageSmokeValidation({
    resultFile,
    write,
    record: {
      run_id: runId,
      generated,
      repository_integrity: { status: "not-tested", detail: repositoryDetail },
      provenance_verification: { status: "not-tested", detail: provenanceDetail },
      smoke_job_result: smokeValidation,
      checks: {
        ...Object.fromEntries(
          [
            "install",
            "cli_available",
            "volume_create_mount",
            "file_lifecycle",
            "volume_unmount_delete",
            "service_shutdown",
          ].map((name) => [name, { status }]),
        ),
        ...smokeValidation?.checks,
      },
      distributions: [{ id: distribution, label, container_core: { status, detail } }],
    },
  });
}
