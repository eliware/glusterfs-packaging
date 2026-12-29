export default function createRpmSmokeValidation({ conductorRunId, results, generated }) {
  const status = results.every((item) => item.package_core.status === "passed")
    ? "passed"
    : "failed";
  return {
    run_id: conductorRunId,
    generated: generated || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    required_baseline: "centos-stream-10",
    checks: {
      install: { status },
      service_start: { status },
      volume_create_mount: { status },
      file_lifecycle: { status },
      volume_unmount_delete: { status },
      service_shutdown: { status },
    },
    distributions: results,
  };
}
