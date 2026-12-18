#!/usr/bin/env node
import path from "node:path";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { default as env } from "../src/lib/env.mjs";
import { repoRoot } from "../src/lib/values.mjs";
import { default as run } from "../src/lib/run.mjs";
import { default as runInteractive } from "../src/lib/run-interactive.mjs";
import localCandidatePackageDir from "../src/package-build/local-candidate.mjs";

const format = env("PACKAGE_FORMAT");
const candidateDir = env("CANDIDATE_DIR");
const workspaceDir = env("WORKSPACE_DIR");
const targetOs = env("TARGET_OS");
const suite = env("DEB_SUITE", "");
const version = env("GLUSTER_VERSION");
const packageVersion = env("PACKAGE_VERSION");
const channel = env("CHANNEL");
const sourceRef = env("SOURCE_REF");
const sourceCommit = env("SOURCE_COMMIT");
const runId = env("CONDUCTOR_RUN_ID");
const docker = env("CONTAINER_RUNTIME", "docker");
if (!format || !["rpm", "deb"].includes(format))
  throw new Error("PACKAGE_FORMAT must be rpm or deb");
for (const [key, value] of Object.entries({
  CANDIDATE_DIR: candidateDir,
  WORKSPACE_DIR: workspaceDir,
  TARGET_OS: targetOs,
  GLUSTER_VERSION: version,
  PACKAGE_VERSION: packageVersion,
  CHANNEL: channel,
  SOURCE_REF: sourceRef,
  SOURCE_COMMIT: sourceCommit,
  CONDUCTOR_RUN_ID: runId,
}))
  if (!value) throw new Error(`${key} is required`);
if (format === "deb" && !suite) throw new Error("DEB_SUITE is required for Debian builds");

const packageDir = localCandidatePackageDir({
  format,
  candidateDir,
  distribution: targetOs,
  suite,
  version,
});
const containerPackageDir = `/candidate/${path.relative(candidateDir, packageDir).split(path.sep).join("/")}`;
const logDirectory = path.join(workspaceDir, "logs");
const buildLog = path.join(logDirectory, `${env("CANDIDATE_ID", "candidate")}.log`);
const builderImage =
  format === "rpm"
    ? "eliware/glusterfs-el10-package-builder:local"
    : `eliware/glusterfs-${targetOs}-${suite}-package-builder:local`;
const builderDockerfile =
  format === "rpm"
    ? path.join(repoRoot, "containers/centos10-builder.Dockerfile")
    : path.join(
        repoRoot,
        targetOs === "ubuntu"
          ? "containers/ubuntu-noble-builder.Dockerfile"
          : "containers/debian-bookworm-builder.Dockerfile",
      );
const commonMounts = [
  "--mount",
  `type=bind,src=${process.execPath},dst=/host-node,readonly`,
  "--mount",
  `type=bind,src=${repoRoot},dst=/packaging,readonly`,
  "--mount",
  `type=bind,src=${workspaceDir},dst=/workspace`,
  "--mount",
  `type=bind,src=${candidateDir},dst=/candidate`,
];
const cacheFamily = format === "rpm" ? "rhel" : targetOs;
if (!["rhel", "debian", "ubuntu"].includes(cacheFamily))
  throw new Error(`unsupported cache family: ${cacheFamily}`);
if (!["stable", "rolling"].includes(channel)) throw new Error(`unsupported channel: ${channel}`);
const runtimeRoot = env("BUILD_STATE_ROOT", "/var/lib/eliware/glusterfs-packaging");
const cacheDir = path.join(env("CCACHE_ROOT", path.join(runtimeRoot, "ccaches")), cacheFamily);
const checkoutDir = path.join(env("CHECKOUT_ROOT", path.join(runtimeRoot, "checkouts")), channel);
await mkdir(cacheDir, { recursive: true });
await mkdir(checkoutDir, { recursive: true });
const buildMounts = [
  "--tmpfs",
  `/workspace:rw,exec,size=${env("BUILD_TMPFS_SIZE", "10g")}`,
  "--tmpfs",
  "/tmp:rw,exec,size=1g",
  "--tmpfs",
  "/var/tmp:rw,exec,size=1g",
  "--mount",
  `type=bind,src=${process.execPath},dst=/host-node,readonly`,
  "--mount",
  `type=bind,src=${repoRoot},dst=/packaging,readonly`,
  "--mount",
  `type=bind,src=${workspaceDir},dst=/seed,readonly`,
  "--mount",
  `type=bind,src=${cacheDir},dst=/cache-disk`,
  "--mount",
  `type=bind,src=${checkoutDir},dst=/checkout`,
  "--mount",
  `type=bind,src=${candidateDir},dst=/candidate`,
];
const runInBuilder = async (args, options = {}) =>
  runInteractive(docker, ["run", "--rm", "--entrypoint", "/host-node", ...args], {
    cwd: repoRoot,
    logFile: buildLog,
    ...options,
  });

await mkdir(packageDir, { recursive: true });
await mkdir(logDirectory, { recursive: true });
await mkdir(workspaceDir, { recursive: true });
await runInteractive(
  docker,
  ["build", "--file", builderDockerfile, "--tag", builderImage, repoRoot],
  { cwd: repoRoot, logFile: buildLog },
);

const buildConfig =
  format === "rpm"
    ? "config/el10-x86_64.env"
    : `config/${targetOs === "ubuntu" ? "ubuntu-noble" : "debian-bookworm"}-amd64.env`;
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
  ...(process.env.JOBS ? ["--env", `JOBS=${process.env.JOBS}`] : []),
  builderImage,
  "/packaging/bin/build-ram-package.mjs",
]);
if (format === "rpm") {
  const rpmFiles = (await readdir(packageDir)).filter((file) => file.endsWith(".rpm"));
  if (!rpmFiles.length) throw new Error(`no RPM packages were built in ${packageDir}`);
  await runInteractive("createrepo_c", ["--update", packageDir], { logFile: buildLog });
  const sums = await run("sha256sum", rpmFiles, { cwd: packageDir, capture: true });
  await writeFile(path.join(packageDir, "SHA256SUMS"), sums.stdout);
}

const smokePackageDir = containerPackageDir;
await runInBuilder(
  [
    "--privileged",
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

if (format === "deb")
  await runInBuilder(
    [
      ...commonMounts,
      "--env",
      `DEB_SUITE=${suite}`,
      "--env",
      "TARGET_ARCH=amd64",
      builderImage,
      "/packaging/bin/make-apt-repository.mjs",
      smokePackageDir,
      "stable",
      "amd64",
    ],
    { logFile: buildLog },
  );

const validation = JSON.parse(await readFile(path.join(candidateDir, "validation.json"), "utf8"));
const result = {
  package_format: format,
  channel,
  source_ref: sourceRef,
  source_commit: sourceCommit,
  version,
  package_version: packageVersion,
  candidate_dir: candidateDir,
  build_log: buildLog,
  smoke_stage: "smoke-1",
  validation,
  ...(format === "deb" ? { distribution: targetOs, suite } : {}),
};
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
