#!/usr/bin/env node
import path from "node:path";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { env, exists, parseEnvFile, repoRoot, run, runInteractive } from "../lib.mjs";
import prepareDebSource from "./checkout.mjs";
import adjustDebSource from "./patches/adjust.mjs";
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
  const changelog = path.join(sourceDir, "debian/changelog");
  const changelogText = await read(changelog, "utf8");
  const packageVersion = readEnv("DEB_PACKAGE_VERSION", config.DEB_PACKAGE_VERSION);
  await write(
    changelog,
    changelogText.replace(/^glusterfs \([^)]*\)/m, "glusterfs (" + packageVersion + ")"),
  );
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
  const parent = path.dirname(sourceDir);
  for (const file of await list(parent))
    if (file.endsWith(".deb")) await copy(path.join(parent, file), path.join(outputDir, file));
  const packages = (await list(outputDir)).filter((file) => file.endsWith(".deb"));
  if (!packages.length) throw new Error("no DEBs were produced in " + outputDir);
  log("Built " + packages.length + " " + target + "/" + suite + " DEB packages into " + outputDir);
}
