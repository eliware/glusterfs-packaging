#!/usr/bin/env node
import path from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { default as env } from "../src/lib/env.mjs";
import createDebPackageBuildResult from "../src/package-build/result.mjs";

const validation = JSON.parse(await readFile(env("VALIDATION_FILE"), "utf8"));
const candidateDir = env("CANDIDATE_DIR");
const result = createDebPackageBuildResult({
  channel: env("CHANNEL"),
  distribution: env("TARGET_OS"),
  suite: env("DEB_SUITE"),
  sourceRef: env("SOURCE_REF"),
  sourceCommit: env("SOURCE_COMMIT"),
  version: env("GLUSTER_VERSION"),
  packageVersion: env("PACKAGE_VERSION"),
  candidateDir,
  buildLog: env("BUILD_LOG"),
  validation,
});
await writeFile(path.join(candidateDir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
