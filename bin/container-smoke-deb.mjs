#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import recordContainerSmokeRun from "../src/package/smoke/container/runner.mjs";
import recordContainerSmokeResult from "../src/package/smoke/container/record.mjs";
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
const target =
  distribution === "ubuntu"
    ? { id: "ubuntu-noble", label: "Ubuntu 24.04 (noble)" }
    : { id: "debian-bookworm", label: "Debian 12 (bookworm)" };
const output = await runContainerProcess({
  runtime: process.env.CONTAINER_RUNTIME || "docker",
  image,
  shellArgs: ["-ceu"],
  script: createDebSmokeScript({ smokeMount, smokeBrick }),
  onStdout: (chunk) => process.stdout.write(chunk),
  onStderr: (chunk) => process.stderr.write(chunk),
});
await recordContainerSmokeRun({
  ...output,
  smokeValidation: output.validation,
  runId: conductorRunId,
  resultFile,
  distribution: target.id,
  label: target.label,
  repositoryDetail: "verified by the conductor",
  provenanceDetail: "verified by the conductor",
  record: (input) => recordContainerSmokeResult({ ...input, write: writeFile }),
  log: console.log,
  setExitCode: (exitCode) => {
    process.exitCode = exitCode;
  },
});
