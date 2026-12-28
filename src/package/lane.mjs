import { default as env } from "../lib/env.mjs";
import { default as exists } from "../lib/exists.mjs";
import { default as waitForCandidate } from "../candidate-readiness/wait.mjs";
import { default as mergePackageSmoke2Records } from "./validation/merge/smoke2-records.mjs";
import { default as packageSmoke2Passed } from "./validation/passed.mjs";
import { default as packageSmoke2Targets } from "./validation/targets.mjs";
import runPackageSmoke2Target from "./lane-target.mjs";
import packageSmoke2Directory from "./validation/directory.mjs";
import signPackageCandidate from "../sign/package-candidate.mjs";
export default async function runPackageSmoke2({
  lane,
  packageRoot,
  smokeWorkspace,
  candidateRoot = null,
  priorRecords = [],
  onResult = async () => {},
  dryRun,
  localStatus,
  withLocalStageLock,
  log,
  repoRoot,
  runId,
  requestId,
  attempt,
}) {
  if (dryRun)
    return packageSmoke2Targets(lane).map((target_os) => ({
      target_os,
      validation: {
        dry_run: true,
        distributions: [
          {
            id: target_os,
            package_core: {
              status: "passed",
            },
          },
        ],
      },
    }));
  const packageDir = packageSmoke2Directory({ packageRoot });
  if (!(await exists(packageDir)))
    throw new Error(`${lane.id}: package directory for smoke-2 is missing: ${packageDir}`);
  if (candidateRoot) {
    log(`${lane.id}: waiting for candidate visibility`, packageDir);
    const manifest = await waitForCandidate({
      candidateDir: candidateRoot,
      packageDir,
      timeoutMs: Number(env("CONDUCTOR_CANDIDATE_READY_TIMEOUT_MS", "120000")),
    });
    log(`${lane.id}: candidate visibility verified`, `${manifest.files.length} files`);
    if (
      await signPackageCandidate({
        candidateRoot,
        packageDir,
        format: lane.format,
        version: lane.version,
      })
    )
      priorRecords = [];
  }
  const pendingTargets = packageSmoke2Targets(lane).filter(
    (target_os) => !priorRecords.some((record) => packageSmoke2Passed(record, target_os)),
  );
  const results = await Promise.all(
    pendingTargets.map((target_os) =>
      runPackageSmoke2Target({
        lane,
        packageDir,
        smokeWorkspace,
        candidateRoot,
        target_os,
        priorRecords,
        localStatus,
        withLocalStageLock,
        log,
        repoRoot,
        runId,
        requestId,
        attempt,
        onResult,
      }),
    ),
  );
  const merged = mergePackageSmoke2Records(lane, priorRecords, results);
  log(`${lane.id}: smoke-2 passed`, merged.map(({ target_os }) => target_os).join(","));
  return merged;
}
