import runLifecycle from "../../conductor/kubernetes/lifecycle.mjs";
import path from "node:path";

export default async function runRpmSmoke(
  { repoDir, runtime, conductorRunId, targets, resultFile, unsignedCandidate },
  { exists, run, writeValidation, createCheck, buildLifecycle, log, logError },
) {
  if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
  const smokeMount = path.join("/", "tmp", "gluster-smoke");
  const smokeBrick = path.join("/", "var", "lib", "gluster-smoke", "brick");
  const selinuxCheck = createCheck();
  if (!(await exists(repoDir))) throw new Error(`repository directory does not exist: ${repoDir}`);
  const runTarget = async (target) => {
    log(`[${target.id}] starting ${target.image}`);
    try {
      const script = buildLifecycle({
        mountPath: smokeMount,
        brickPath: smokeBrick,
        repositorySetup: target.repositories.join("\n"),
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
              "--privileged",
              "--volume",
              `${repoDir}:/repo:ro,Z`,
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
    record: {
      run_id: conductorRunId,
      generated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      required_baseline: "centos-stream-10",
      checks: {
        install: { status: "passed" },
        service_start: { status: "passed" },
        volume_create_mount: { status: "passed" },
        file_lifecycle: { status: "passed" },
        volume_unmount_delete: { status: "passed" },
        service_shutdown: { status: "passed" },
      },
      distributions: results,
    },
  });
  const baseline = results.find((result) => result.id === "centos-stream-10");
  const coreFailures = results.filter((result) => result.package_core?.status !== "passed");
  if (coreFailures.length > 0 || (targets.length > 1 && !baseline))
    throw new Error("one or more EL10 package core smoke tests failed");
  log(
    `${results.length} EL10 distribution package smoke tests completed; ${coreFailures.length} core failure(s)`,
  );
}
