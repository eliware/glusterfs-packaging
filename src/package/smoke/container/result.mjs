import writePackageSmokeValidation from "../../smoke-validation.mjs";

export default async function writeContainerSmokeResult({
  runId,
  resultFile,
  distribution,
  label,
  status,
  detail,
  repositoryDetail,
  provenanceDetail,
  generated,
  write,
}) {
  const validation = await writePackageSmokeValidation({
    resultFile,
    write,
    record: {
      run_id: runId,
      generated,
      repository_integrity: { status: "not-tested", detail: repositoryDetail },
      provenance_verification: { status: "not-tested", detail: provenanceDetail },
      checks: Object.fromEntries(
        [
          "install",
          "cli_available",
          "volume_create_mount",
          "file_lifecycle",
          "volume_unmount_delete",
          "service_shutdown",
        ].map((name) => [name, { status }]),
      ),
      distributions: [{ id: distribution, label, container_core: { status, detail } }],
    },
  });
  return validation;
}
