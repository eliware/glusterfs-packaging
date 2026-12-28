#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import recordDebSmokeOutput from "../src/package/smoke/container/launch/deb.mjs";
import runContainerProcess from "../src/package/smoke/container/process.mjs";
import createDebSmokeScript from "../src/package/smoke/container/scripts/deb.mjs";
import createSmokePaths from "../src/package/smoke/paths.mjs";

const { mountRoot: smokeMount, brickRoot: smokeBrick } = createSmokePaths();
const image = process.env.IMAGE || process.env.IMAGE_TAG;
const distribution = process.env.DISTRIBUTION || "debian";
const resultFile = process.env.CONTAINER_VALIDATION_FILE || "validation.json";
const conductorRunId = process.env.CONDUCTOR_RUN_ID;
if (!image) throw new Error("IMAGE is required");
if (!conductorRunId) throw new Error("CONDUCTOR_RUN_ID is required");
const output = await runContainerProcess({
  runtime: process.env.CONTAINER_RUNTIME || "docker",
  image,
  shellArgs: ["-ceu"],
  script: createDebSmokeScript({ smokeMount, smokeBrick }),
  onStdout: (chunk) => process.stdout.write(chunk),
  onStderr: (chunk) => process.stderr.write(chunk),
});
await recordDebSmokeOutput({
  output,
  runId: conductorRunId,
  resultFile,
  distribution,
  write: writeFile,
  log: console.log,
  setExitCode: (exitCode) => {
    process.exitCode = exitCode;
  },
});
