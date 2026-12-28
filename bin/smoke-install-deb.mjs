#!/usr/bin/env node
import { default as env } from "../src/lib/env.mjs";
import { default as run } from "../src/lib/run.mjs";
import writeValidation from "../src/package/smoke/validation.mjs";
import buildLifecycle from "../src/package/smoke/deb-lifecycle.mjs";
import runDebSmoke from "../src/package/smoke/install-deb.mjs";

await runDebSmoke(
  {
    repoDir: env("REPO_DIR"),
    target: env("SMOKE_OS", "debian-bookworm"),
    resultFile: env("SMOKE_RESULT", ""),
    conductorRunId: env("CONDUCTOR_RUN_ID"),
    runtime: env("CONTAINER_RUNTIME", "docker"),
  },
  { run, writeValidation, buildLifecycle, log: console.log },
);
