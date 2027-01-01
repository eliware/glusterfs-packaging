export default function createRpmSmokeValidation({ conductorRunId, results, generated }) {
  const status = results.every((item) => item.package_core.status === "passed")
    ? "passed"
    : "failed";
  return {
    run_id: conductorRunId,
    generated: generated || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    required_baseline: "centos-stream-10",
    stage: "smoke-2",
    checks: {
      install: { status },
      signed_metadata: { status },
      installed_commands: { status },
      version_match: { status },
    },
    distributions: results,
  };
}
