import path from "node:path";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { repoRoot } from "../lib/values.mjs";
import { default as env } from "../lib/env.mjs";
import { default as exists } from "../lib/exists.mjs";
import { default as parseEnvFile } from "../lib/parse-env-file.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import { default as commandExists } from "../lib/command-exists.mjs";
import pythonPatchAction from "../python-patch.mjs";
import prepareRpmSource from "./rpms/prepare-source.mjs";
import configureRpmSource from "./rpms/configure-source.mjs";
import collectRpmArtifacts from "./rpms/collect-artifacts.mjs";
import buildSelinuxRpms from "./rpms/selinux.mjs";

export default async function buildRpms() {
  const configFile = env("BUILD_CONFIG", path.join(repoRoot, "config/el10-x86_64.env"));
  if (!(await exists(configFile))) throw new Error(`build config does not exist: ${configFile}`);
  const config = { ...(await parseEnvFile(configFile)), ...process.env };
  const sourceDir = env("SOURCE_DIR", path.join(repoRoot, "source"));
  const outputDir = env("OUTPUT_DIR", path.join(repoRoot, "artifacts/el10/x86_64/stable"));
  const selinuxDir = env("SELINUX_SOURCE_DIR", path.join(repoRoot, "selinux-source"));
  const sourceRef = env("SOURCE_REF", config.GLUSTER_TAG);
  const sourceCommit = env("SOURCE_COMMIT", "");
  await mkdir(sourceDir, { recursive: true });
  await mkdir(outputDir, { recursive: true });
  for (const file of await readdir(outputDir))
    if (file.endsWith(".rpm")) await rm(path.join(outputDir, file), { force: true });
  const packageVersionOverride = env("PACKAGE_VERSION_OVERRIDE");
  await prepareRpmSource({
    config,
    exists,
    packageVersionOverride,
    patchFile: path.join(repoRoot, "patches", "python312-version-detection.patch"),
    pythonMacroFile: path.join(sourceDir, "contrib/aclocal/python.m4"),
    pythonPatchAction,
    readFile,
    rm,
    run,
    runInteractive,
    sourceDir,
    sourceMainDir: env("SOURCE_MAIN_DIR"),
    sourcePrepared: env("SOURCE_PREPARED", "0") === "1",
    sourceRef,
    sourceCommit,
    writeFile,
    applyPatches: env("APPLY_PATCHES", "1") === "1",
  });
  const { buildEnv } = await configureRpmSource({
    commandExists,
    config,
    copyFile,
    env,
    exists,
    mkdir,
    packageVersionOverride,
    readFile,
    rm,
    run,
    runInteractive,
    sourceDir,
    writeFile,
  });
  if (env("BUILD_ONLY", "0") === "1") {
    const jobs = env("JOBS", String((await run("nproc", [], { capture: true })).stdout.trim()));
    await runInteractive("make", ["-j", jobs], { cwd: sourceDir, env: buildEnv });
    console.log(`Incremental compile check passed for ${sourceDir}`);
    return;
  }
  await runInteractive("make", ["-C", "extras/LinuxRPM", "glusterrpms_without_autogen"], {
    cwd: sourceDir,
    env: buildEnv,
  });
  await buildSelinuxRpms({ config, selinuxDir, exists, list: readdir, remove: rm, runInteractive });
  await collectRpmArtifacts({
    directories: [path.join(sourceDir, "extras/LinuxRPM"), selinuxDir],
    outputDir,
    list: readdir,
    copyFile,
  });
  console.log(`Built packages into ${outputDir}`);
}
