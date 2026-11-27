import path from "node:path";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import {
  repoRoot,
  env,
  exists,
  parseEnvFile,
  run,
  runInteractive,
  commandExists,
} from "../lib.mjs";
import pythonPatchAction from "../python-patch.mjs";
import prepareRpmSource from "./rpms/prepare-source.mjs";
import configureRpmSource from "./rpms/configure-source.mjs";

export default async function buildRpms() {
  const configFile = env("BUILD_CONFIG", path.join(repoRoot, "config/el10-x86_64.env"));
  if (!(await exists(configFile))) throw new Error(`build config does not exist: ${configFile}`);
  const config = { ...(await parseEnvFile(configFile)), ...process.env };
  const sourceDir = env("SOURCE_DIR", path.join(repoRoot, "source"));
  const outputDir = env("OUTPUT_DIR", path.join(repoRoot, "artifacts/el10/x86_64/stable"));
  const selinuxDir = env("SELINUX_SOURCE_DIR", path.join(repoRoot, "selinux-source"));
  const sourceRef = env("SOURCE_REF", config.GLUSTER_TAG);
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
    sourceRef,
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
  for (const file of await readdir(path.join(sourceDir, "extras/LinuxRPM")))
    if (file.endsWith(".rpm"))
      await copyFile(path.join(sourceDir, "extras/LinuxRPM", file), path.join(outputDir, file));
  if (!(await exists(path.join(selinuxDir, "glusterfs-selinux.spec"))))
    await runInteractive("git", [
      "clone",
      "--branch",
      config.SELINUX_TAG,
      "--depth",
      "1",
      config.SELINUX_REPOSITORY,
      selinuxDir,
    ]);
  for (const target of ["prep", "rpms", "srcrpm"])
    await runInteractive("make", [target], { cwd: selinuxDir });
  for (const file of await readdir(selinuxDir))
    if (file.endsWith(".rpm"))
      await copyFile(path.join(selinuxDir, file), path.join(outputDir, file));
  console.log(`Built packages into ${outputDir}`);
}
