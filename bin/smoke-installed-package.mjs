#!/usr/bin/env node
import path from "node:path";
import { readdir, readFile, lstat } from "node:fs/promises";
import { default as env } from "../src/lib/env.mjs";
import { repoRoot } from "../src/lib/values.mjs";
import { default as run } from "../src/lib/run.mjs";
import { default as runInteractive } from "../src/lib/run-interactive.mjs";
import writePackageSmokeValidation from "../src/package/smoke/validation.mjs";
import listFiles from "../src/conductor/workflow/candidate-files.mjs";
import validateFiles from "../src/package/smoke/installed/files.mjs";
import installSmokePackages from "../src/package/smoke/installed/installer.mjs";
import runInstalledPackageLifecycle from "../src/package/smoke/installed/lifecycle.mjs";
import createSmokePaths from "../src/package/smoke/paths.mjs";

const smokePaths = createSmokePaths();
const smokeMount = env("SMOKE_MOUNT_ROOT", smokePaths.mountRoot);
const format = env("PACKAGE_FORMAT");
const packageDir = env("PACKAGE_DIR");
const resultFile = env("SMOKE_RESULT", path.join(repoRoot, "validation.json"));
const smokeBrickRoot = env("SMOKE_BRICK_ROOT", smokePaths.brickRoot);
const distribution = env(
  "SMOKE_DISTRIBUTION",
  format === "rpm" ? "centos-stream-10" : "debian-bookworm",
);
const conductorRunId = env("CONDUCTOR_RUN_ID");
if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
if (!format || !["rpm", "deb"].includes(format))
  throw new Error("PACKAGE_FORMAT must be rpm or deb");
if (!packageDir) throw new Error("PACKAGE_DIR is required");

const files = await listFiles({
  root: packageDir,
  readFile,
  readdir,
  stat: async (file) => {
    const info = await lstat(file);
    if (!info.isFile() || info.nlink !== 1)
      throw new Error("Package input must be a regular file without links");
    return info;
  },
});
validateFiles({ files, format, environment: process.env });
await installSmokePackages({ format, packageDir, files, run, runInteractive });
await runInstalledPackageLifecycle({ runInteractive, smokeMount, smokeBrickRoot });
await writePackageSmokeValidation({
  resultFile,
  record: {
    run_id: conductorRunId,
    lane: env("CONDUCTOR_SMOKE_LANE"),
    request_id: env("CONDUCTOR_SMOKE_REQUEST_ID"),
    attempt: Number(env("CONDUCTOR_SMOKE_ATTEMPT")),
    distribution: env("CONDUCTOR_SMOKE_DISTRIBUTION"),
    stage: env("CONDUCTOR_SMOKE_STAGE"),
    source_commit: env("CONDUCTOR_SOURCE_REVISION"),
    candidate_digest: env("CONDUCTOR_SMOKE_CANDIDATE_DIGEST"),
    generated: new Date().toISOString(),
    package_format: format,
    repository_integrity: {
      status: "not-tested",
      detail: "verified by the conductor after publication",
    },
    provenance_verification: {
      status: "not-tested",
      detail: "generated and verified by the conductor after publication",
    },
    checks: {
      install: { status: "passed" },
      service_start: { status: "passed" },
      volume_create_mount: { status: "passed" },
      file_lifecycle: { status: "passed" },
      volume_unmount_delete: { status: "passed" },
      service_shutdown: { status: "passed" },
    },
    distributions: [{ id: distribution, label: distribution, package_core: { status: "passed" } }],
  },
});
console.log(`${format.toUpperCase()} package lifecycle smoke test passed`);
