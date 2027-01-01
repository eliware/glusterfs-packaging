import runLifecycle from "../../conductor/kubernetes/lifecycle.mjs";
import createSmokePaths from "./paths.mjs";
import aggregateSmoke from "./install/aggregate.mjs";

export default async function runRpmSmoke(
  { repoDir, runtime, conductorRunId, targets, resultFile },
  { exists, run, writeValidation, createCheck, buildLifecycle, log, logError },
) {
  if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
  const { mountRoot: smokeMount, brickRoot: smokeBrick } = createSmokePaths();
  const selinuxCheck = createCheck();
  if (!(await exists(repoDir))) throw new Error(`repository directory does not exist: ${repoDir}`);
  const runTarget = async (target) => {
    log(`[${target.id}] starting ${target.image}`);
    try {
      const script = buildLifecycle({
        fingerprint: "82ECA351E170E8340B53B476EDCB5E0779687D60",
        mountPath: smokeMount,
        brickPath: smokeBrick,
        selinuxCheck: selinuxCheck.script,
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
              process.env.SMOKE_NETWORK || "bridge",
              "--cap-drop=ALL",
              "--cap-add=SYS_CHROOT",
              "--cap-add=DAC_OVERRIDE",
              "--cap-add=CHOWN",
              "--cap-add=FOWNER",
              "--cap-add=SETUID",
              "--cap-add=SETGID",
              "--cap-add=SETFCAP",
              "--security-opt=no-new-privileges",
              "--tmpfs",
              "/scratch:exec",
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
  return aggregateSmoke({ targets, runTarget, writeValidation, resultFile, conductorRunId, log });
}
