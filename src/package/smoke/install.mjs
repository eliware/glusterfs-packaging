import runLifecycle from "../../conductor/kubernetes/lifecycle.mjs";
import createSmokePaths from "./paths.mjs";
import createRpmSmokeValidation from "./install/validation.mjs";

export default async function runRpmSmoke(
  { repoDir, runtime, conductorRunId, targets, resultFile, unsignedCandidate },
  { exists, run, writeValidation, createCheck, buildLifecycle, log, logError },
) {
  if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
  const { mountRoot: smokeMount, brickRoot: smokeBrick } = createSmokePaths();
  const selinuxCheck = createCheck();
  if (!(await exists(repoDir))) throw new Error(`repository directory does not exist: ${repoDir}`);
  const runTarget = async (target) => {
    target = {
      ...target,
      image:
        process.env["SMOKE_IMAGE_" + target.id.toUpperCase().replaceAll("-", "_")] ||
        (target.id === "centos-stream-10" && process.env.RPM_BUILDER_IMAGE) ||
        target.image,
    };
    log(`[${target.id}] starting ${target.image}`);
    try {
      const script = buildLifecycle({
        mountPath: smokeMount,
        brickPath: smokeBrick,
        selinuxCheck: selinuxCheck.script,
        gpgCheck: unsignedCandidate ? "0" : "1",
      });
      const output = process.env.KUBERNETES_SERVICE_HOST
        ? await runLifecycle({
            image: target.image,
            script,
            repoDir,
            format: "rpm",
            target: target.id,
            runId: conductorRunId,
          })
        : await run(
            runtime,
            [
              "run",
              "--rm",
              "--network",
              process.env.SMOKE_NETWORK || "none",
              "--device=/dev/fuse",
              "--cap-drop=ALL",
              "--cap-add=SYS_ADMIN",
              "--cap-add=DAC_OVERRIDE",
              "--security-opt=no-new-privileges",
              "--volume",
              `${repoDir}:/repo:ro`,
              target.image,
              "bash",
              "-euc",
              script,
            ],
            { capture: true },
          );
      const { status, detail } = selinuxCheck.parse(output.stdout);
      log(`[${target.id}] package core passed; SELinux ${status}`);
      return {
        id: target.id,
        label: target.label || target.id,
        image: target.image,
        package_core: { status: "passed" },
        selinux: { status, detail },
        smoke_validation: output.validation,
      };
    } catch (error) {
      logError(`[${target.id}] package core failed: ${error.message}`);
      return {
        id: target.id,
        label: target.label || target.id,
        image: target.image,
        package_core: { status: "failed", detail: error.message },
        selinux: { status: "not-tested", detail: "core test failed" },
      };
    }
  };
  const results = await Promise.all(targets.map(runTarget));
  await writeValidation({
    resultFile,
    record: createRpmSmokeValidation({ conductorRunId, results }),
  });
  const baseline = results.find((result) => result.id === "centos-stream-10");
  const coreFailures = results.filter((result) => result.package_core?.status !== "passed");
  if (coreFailures.length > 0 || (targets.length > 1 && !baseline))
    throw new Error("one or more EL10 package core smoke tests failed");
  log(
    `${results.length} EL10 distribution package smoke tests completed; ${coreFailures.length} core failure(s)`,
  );
}
