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
import stageImage from "../src/conductor/kubernetes/stage-image.mjs";
const id = "centos-stream-10";
const image = stageImage({
  repoDir: env("REPO_DIR"),
  environment: {
    RPM_BUILDER_IMAGE: env("RPM_BUILDER_IMAGE"),
    CONDUCTOR_SMOKE_DISTRIBUTION: env("SMOKE_OS", id),
  },
});
const targets = [{ id, label: "CentOS Stream 10", image }];
import runRpmSmoke from "../src/package/smoke/install.mjs";

await runRpmSmoke(
  {
    repoDir: env("REPO_DIR", path.join(repoRoot, "artifacts/el10/x86_64/stable")),
    runtime: env("CONTAINER_RUNTIME", "docker"),
    conductorRunId: env("CONDUCTOR_RUN_ID"),
    targets,
    resultFile: env("SMOKE_RESULT", ""),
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
