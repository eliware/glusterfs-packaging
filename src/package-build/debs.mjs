#!/usr/bin/env node
import path from "node:path";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as exists } from "../lib/exists.mjs";
import { default as parseEnvFile } from "../lib/parse-env-file.mjs";
import { repoRoot } from "../lib/values.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import prepareDebSource from "./checkout.mjs";
import adjustDebSource from "./patches/adjust.mjs";
import updateDebChangelog from "./debs/changelog.mjs";
import collectDebArtifacts from "./debs/artifacts.mjs";
export default async function buildDebs(options = {}) {
  const {
    environment = process.env,
    repoRoot: root = repoRoot,
    env: readEnv = env,
    exists: has = exists,
    parseEnvFile: readConfig = parseEnvFile,
    run: execute = run,
    runInteractive: executeInteractive = runInteractive,
    mkdir: makeDirectory = mkdir,
    readFile: read = readFile,
    readdir: list = readdir,
    rm: remove = rm,
    writeFile: write = writeFile,
    copyFile: copy = copyFile,
    createReadStream: openStream = createReadStream,
    log = console.log,
  } = options;
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/debian-bookworm-amd64.env"));
  const config = {
    ...(await readConfig(configFile)),
    ...environment,
  };
  const target = config.TARGET_OS;
  const suite = config.DEB_SUITE;
  const workspace = readEnv("WORKSPACE_ROOT", "/workspaces/" + target + "-" + suite);
  const sourceDir = readEnv("SOURCE_DIR", path.join(workspace, "source"));
  const outputDir = readEnv(
    "OUTPUT_DIR",
    path.join(
      root,
      "artifacts",
      target,
      suite,
      config.TARGET_ARCH,
      config.GLUSTER_VERSION || "11.2",
    ),
  );
  const sourceRef = readEnv("SOURCE_REF", config.GLUSTER_TAG || "v11.2");
  const jobs = readEnv(
    "JOBS",
    String(
      (
        await execute("nproc", [], {
          capture: true,
        })
      ).stdout.trim(),
    ),
  );
  if (!target || !suite) throw new Error("TARGET_OS and DEB_SUITE are required");
  for (const tool of ["git", "dpkg-buildpackage", "mk-build-deps", "sha256sum"])
    await execute("which", [tool]);

  await prepareDebSource({
    root,
    workspace,
    sourceDir,
    outputDir,
    sourceRef,
    sourceCommit: readEnv("SOURCE_COMMIT", ""),
    config,
    readEnv,
    has,
    execute,
    executeInteractive,
    makeDirectory,
    read,
    openStream,
    remove,
  });
  await adjustDebSource({ sourceDir, target, has, read, write, log });
  const packageVersion = readEnv("DEB_PACKAGE_VERSION", config.DEB_PACKAGE_VERSION);
  await updateDebChangelog({ sourceDir, packageVersion, read, write });
  await executeInteractive("apt-get", ["update"]);
  await executeInteractive(
    "mk-build-deps",
    ["--install", "--tool=apt-get -y --no-install-recommends", "debian/control"],
    {
      cwd: sourceDir,
    },
  );
  await executeInteractive("dpkg-buildpackage", ["-us", "-uc", "-b", "-j" + jobs], {
    cwd: sourceDir,
    env: {
      ...environment,
      CCACHE_BASEDIR: sourceDir,
      CCACHE_COMPILERCHECK: "content",
      CCACHE_NOHASHDIR: "1",
      DEB_BUILD_OPTIONS: "parallel=" + jobs,
      PATH: `/usr/lib/ccache:${environment.PATH || ""}`,
    },
  });
  const packages = await collectDebArtifacts({ sourceDir, outputDir, list, copy });
  log("Built " + packages.length + " " + target + "/" + suite + " DEB packages into " + outputDir);
}
