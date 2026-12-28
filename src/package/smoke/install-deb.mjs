import runLifecycle from "../../conductor/kubernetes/lifecycle.mjs";
import createSmokePaths from "./paths.mjs";
import createDebSmokeValidation from "./install-deb/validation.mjs";

const { createValidation, targets } = createDebSmokeValidation();
export default async function runDebSmoke(
  { repoDir, target, resultFile, conductorRunId, runtime },
  { run, writeValidation, buildLifecycle, log },
) {
  if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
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
        record: createValidation({
          conductorRunId,
          result,
          status: "failed",
        }),
      });
    throw error;
  }
  await writeValidation({
    resultFile,
    record: createValidation({ conductorRunId, result, status: "passed" }),
  });
  log("DEB smoke test passed for " + target);
}
