#!/usr/bin/env node
import path from "node:path";
import { default as env } from "../src/lib/env.mjs";
import { repoRoot } from "../src/lib/values.mjs";
import { default as exists } from "../src/lib/exists.mjs";
import { readFile } from "node:fs/promises";
import { default as run } from "../src/lib/run.mjs";
import writeValidation from "../src/package/smoke/validation.mjs";
import createCheck from "../src/package/smoke/selinux.mjs";
import buildLifecycle from "../src/package/smoke/rpm-lifecycle.mjs";
import resolveTargets from "../src/package/smoke/targets.mjs";

const matrixFile = env("SMOKE_MATRIX", path.join(repoRoot, "config/alternate-os-smoke.json"));
const targets = await resolveTargets({ matrixFile, selectedId: env("SMOKE_OS", ""), readFile });
import runRpmSmoke from "../src/package/smoke/install.mjs";

await runRpmSmoke(
  {
    repoDir: env("REPO_DIR", path.join(repoRoot, "artifacts/el10/x86_64/stable")),
    runtime: env("CONTAINER_RUNTIME", "docker"),
    conductorRunId: env("CONDUCTOR_RUN_ID"),
    targets,
    resultFile: env("SMOKE_RESULT", ""),
    unsignedCandidate: env("UNSIGNED_CANDIDATE", "0") === "1",
  },
  {
    exists,
    readFile,
    run,
    writeValidation,
    createCheck,
    buildLifecycle,
    log: console.log,
    logError: console.error,
  },
);
