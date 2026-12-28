#!/usr/bin/env node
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
import prepareDebChangelog from "./debs/prepare-changelog.mjs";
import collectDebArtifacts from "./debs/artifacts.mjs";
import resolveDebBuildConfig from "./debs/config.mjs";
import loadDebBuildConfig from "./debs/config-file.mjs";
import preflightDebTools from "./debs/preflight.mjs";
import createDebBuildEnvironment from "./debs/build-environment.mjs";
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
  const config = await loadDebBuildConfig({ root, environment, readEnv, readConfig });
  const { target, suite, workspace, sourceDir, outputDir, sourceRef, jobs } =
    await resolveDebBuildConfig({ root, config, readEnv, execute });
  await preflightDebTools({ execute });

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
  await prepareDebChangelog({ sourceDir, config, readEnv, read, write });
  await executeInteractive("apt-get", ["update"]);
  await executeInteractive(
    "mk-build-deps",
    ["--install", "--tool=apt-get -y --no-install-recommends", "debian/control"],
    {
      cwd: sourceDir,
    },
  );
  const build = createDebBuildEnvironment({ environment, sourceDir, jobs });
  await executeInteractive("dpkg-buildpackage", build.args, build.options);
  const packages = await collectDebArtifacts({ sourceDir, outputDir, list, copy });
  log("Built " + packages.length + " " + target + "/" + suite + " DEB packages into " + outputDir);
}
