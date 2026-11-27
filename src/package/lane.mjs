import path from "node:path";
import { env, exists } from "../lib.mjs";
import { waitForCandidate } from "../candidate-readiness.mjs";
import {
  mergePackageSmoke2Records,
  packageSmoke2Passed,
  packageSmoke2Targets,
} from "./validation.mjs";
import runPackageSmoke2Target from "./lane-target.mjs";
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
  const packageDir = resolveSmokePackageDir(lane, packageRoot, candidateRoot);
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
        onResult,
      }),
    ),
  );
  const merged = mergePackageSmoke2Records(lane, priorRecords, results);
  log(`${lane.id}: smoke-2 passed`, merged.map(({ target_os }) => target_os).join(","));
  return merged;
}
function resolveSmokePackageDir(lane, packageRoot, candidateRoot) {
  if (lane.format === "rpm") return candidateRoot ? path.join(packageRoot, "rpm") : packageRoot;
  return candidateRoot
    ? path.join(packageRoot, "deb", lane.distribution, lane.suite, "amd64", lane.version)
    : packageRoot;
}
