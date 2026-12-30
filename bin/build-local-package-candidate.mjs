#!/usr/bin/env node
import createCandidateBuilder from "../src/package-build/candidate/builder.mjs";
import createCandidateResult from "../src/package-build/candidate/result.mjs";
import createRpmRepository from "../src/package-build/candidate/rpm-repository.mjs";
import createAptRepository from "../src/package-build/candidate/apt-repository.mjs";

import path from "node:path";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { repoRoot } from "../src/lib/values.mjs";
import { default as run } from "../src/lib/run.mjs";
import { default as runInteractive } from "../src/lib/run-interactive.mjs";
import createWorkflowConfig from "../src/package-build/candidate/workflow.mjs";

const {
  format,
  candidateDir,
  workspaceDir,
  targetOs,
  suite,
  version,
  packageVersion,
  channel,
  sourceRef,
  sourceCommit,
  runId,
  docker,
  packageDir,
  containerPackageDir,
  logDirectory,
  buildLog,
  builderImage,
  builderDockerfile,
  commonMounts,
  cacheDir,
  checkoutDir,
  buildMounts,
  buildConfig,
  jobs,
  smokeNetwork,
} = createWorkflowConfig();
await mkdir(cacheDir, { recursive: true });
await mkdir(checkoutDir, { recursive: true });
const runInBuilder = createCandidateBuilder({ runInteractive, docker, repoRoot, buildLog });

await mkdir(packageDir, { recursive: true });
await mkdir(logDirectory, { recursive: true });
await mkdir(workspaceDir, { recursive: true });
await runInteractive(
  docker,
  ["build", "--file", builderDockerfile, "--tag", builderImage, repoRoot],
  { cwd: repoRoot, logFile: buildLog },
);

await runInBuilder([
  ...buildMounts,
  "--env",
  `BUILD_CONFIG=/packaging/${buildConfig}`,
  "--env",
  `PACKAGE_FORMAT=${format}`,
  "--env",
  `TARGET_OS=${targetOs}`,
  "--env",
  `DEB_SUITE=${suite}`,
  "--env",
  `SOURCE_REF=${sourceRef}`,
  "--env",
  `SOURCE_COMMIT=${sourceCommit}`,
  "--env",
  `GLUSTER_VERSION=${version}`,
  "--env",
  `DEB_PACKAGE_VERSION=${packageVersion}`,
  "--env",
  `PACKAGE_VERSION_OVERRIDE=${packageVersion}`,
  "--env",
  "SOURCE_DIR=/workspace/source",
  "--env",
  "SOURCE_MAIN_DIR=/workspace/source-main",
  "--env",
  "SELINUX_SOURCE_DIR=/workspace/selinux-source",
  "--env",
  "WORKSPACE_ROOT=/workspace",
  "--env",
  "CCACHE_DIR=/workspace/ccache",
  "--env",
  "SOURCE_PREPARED=1",
  "--env",
  `OUTPUT_DIR=${containerPackageDir}`,
  ...(jobs ? ["--env", `JOBS=${jobs}`] : []),
  builderImage,
  "/packaging/bin/build-ram-package.mjs",
]);
if (format === "rpm")
  await createRpmRepository({
    readdir,
    packageDir,
    runInteractive,
    run,
    writeFile,
    path,
    buildLog,
  });

const smokePackageDir = containerPackageDir;
if (format === "deb")
  await createAptRepository({
    runInBuilder,
    commonMounts,
    suite,
    builderImage,
    smokePackageDir,
    buildLog,
  });

await runInBuilder(
  [
    "--network",
    smokeNetwork,
    "--device=/dev/fuse",
    "--cap-drop=ALL",
    "--cap-add=SYS_ADMIN",
    "--cap-add=DAC_OVERRIDE",
    "--security-opt=no-new-privileges",
    "--env",
    "LOCAL_PACKAGE_BUILD=1",
    "--env",
    "PACKAGE_VERSION=" + packageVersion,
    ...commonMounts,
    "--env",
    `PACKAGE_FORMAT=${format}`,
    "--env",
    `PACKAGE_DIR=${smokePackageDir}`,
    "--env",
    "SMOKE_RESULT=/candidate/validation.json",
    "--env",
    `SMOKE_BRICK_ROOT=/var/lib/gluster-smoke/${runId}`,
    "--env",
    `SMOKE_DISTRIBUTION=${format === "rpm" ? "centos-stream-10" : `${targetOs}-${suite}`}`,
    "--env",
    `CONDUCTOR_RUN_ID=${runId}`,
    builderImage,
    "/packaging/bin/smoke-installed-package.mjs",
  ],
  { logFile: buildLog },
);

const validation = JSON.parse(await readFile(path.join(candidateDir, "validation.json"), "utf8"));
const result = createCandidateResult({
  validation,
  format,
  channel,
  sourceRef,
  sourceCommit,
  version,
  packageVersion,
  candidateDir,
  buildLog,
  targetOs,
  suite,
});
await writeFile(path.join(candidateDir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
await runInteractive(
  "node",
  [
    path.join(repoRoot, "bin/candidate-readiness.mjs"),
    "--write",
    "--candidate-dir",
    candidateDir,
    "--package-dir",
    packageDir,
  ],
  { cwd: repoRoot },
);
console.log(`Local ${format.toUpperCase()} candidate ready: ${candidateDir}`);
