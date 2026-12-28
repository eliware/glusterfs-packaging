#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import recordRpmContainerSmokeRun from "../src/package/smoke/container/rpm-runner.mjs";
import runContainerProcess from "../src/package/smoke/container/process.mjs";
import createRpmSmokeScript from "../src/package/smoke/container/scripts/rpm.mjs";
import createSmokePaths from "../src/package/smoke/paths.mjs";

const { mountRoot: smokeMount, brickRoot: smokeBrick } = createSmokePaths();
const image = process.env.IMAGE_TAG;
const resultFile = process.env.CONTAINER_VALIDATION_FILE || "validation.json";
const distribution = process.env.IMAGE_DISTRIBUTION || "centos-stream";
const conductorRunId = process.env.CONDUCTOR_RUN_ID;
if (!image) throw new Error("IMAGE_TAG is required");
if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");

const core = await runContainerProcess({
  runtime: process.env.CONTAINER_RUNTIME || "docker",
  image,
  shellArgs: ["-lc"],
  script: createRpmSmokeScript({ smokeMount, smokeBrick }),
});
await recordRpmContainerSmokeRun({
  code: core.code,
  stdout: core.stdout,
  stderr: core.stderr,
  smokeValidation: core.validation,
  runId: conductorRunId,
  resultFile,
  distribution,
  write: writeFile,
  log: console.log,
  setExitCode: (code) => {
    process.exitCode = code;
  },
});
