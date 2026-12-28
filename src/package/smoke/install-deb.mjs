import runLifecycle from "../../conductor/kubernetes/lifecycle.mjs";
import createSmokePaths from "./paths.mjs";
export default async function runDebSmoke(
  { repoDir, target, resultFile, conductorRunId, runtime },
  { run, writeValidation, buildLifecycle, log },
) {
  if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
  const targets = {
    "debian-bookworm": { label: "Debian 12 (bookworm)", image: "debian:12-slim" },
    "ubuntu-noble": { label: "Ubuntu 24.04 (noble)", image: "ubuntu:24.04" },
  };
  const selected = targets[target];
  if (!repoDir) throw new Error("REPO_DIR is required");
  if (!selected) throw new Error("unknown DEB smoke target: " + target);
  const { mountRoot: mountPath, brickRoot: brickPath } = createSmokePaths();
  const lifecycle = buildLifecycle({ mountPath, brickPath });
  const result = {
    id: target,
    label: selected.label,
    image: selected.image,
    package_format: "deb",
    package_core: { status: "not-tested" },
  };
  const checks = (status) =>
    Object.fromEntries(
      [
        "install",
        "service_start",
        "volume_create_mount",
        "file_lifecycle",
        "volume_unmount_delete",
        "service_shutdown",
      ].map((name) => [name, { status }]),
    );
  try {
    if (process.env.KUBERNETES_SERVICE_HOST) {
      const lifecycleResult = await runLifecycle({
        image: selected.image,
        script: lifecycle,
        repoDir,
        format: "deb",
        target,
        runId: conductorRunId,
      });
      result.smoke_validation = lifecycleResult.validation;
    } else
      await run(runtime, [
        "run",
        "--rm",
        "--privileged",
        "--volume",
        repoDir + ":/repo:ro",
        selected.image,
        "bash",
        "-euc",
        lifecycle,
      ]);
    result.package_core = { status: "passed" };
  } catch (error) {
    result.package_core = { status: "failed", detail: error.message };
    if (resultFile)
      await writeValidation({
        resultFile,
        record: {
          run_id: conductorRunId,
          generated: new Date().toISOString(),
          package_format: "deb",
          repository_integrity: {
            status: "not-tested",
            detail: "verified by the conductor after publication",
          },
          provenance_verification: {
            status: "not-tested",
            detail: "generated and verified by the conductor after publication",
          },
          checks: checks("failed"),
          distributions: [result],
        },
      });
    throw error;
  }
  await writeValidation({
    resultFile,
    record: {
      run_id: conductorRunId,
      generated: new Date().toISOString(),
      package_format: "deb",
      repository_integrity: {
        status: "not-tested",
        detail: "verified by the conductor after publication",
      },
      provenance_verification: {
        status: "not-tested",
        detail: "generated and verified by the conductor after publication",
      },
      checks: checks("passed"),
      distributions: [result],
    },
  });
  log("DEB smoke test passed for " + target);
}
