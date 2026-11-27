#!/usr/bin/env node
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import path from "node:path";
import { METADATA_VERSION, withMetadataVersion } from "./metadata/version.mjs";
import { promisify } from "node:util";

const defaultRepoRoot = path.resolve(import.meta.dirname, "..");
export default async function resetDefault(options = {}) {
  const {
    argv = process.argv,
    environment = process.env,
    repoRoot = defaultRepoRoot,
    copy = cp,
    makeDirectory = mkdir,
    read = readFile,
    list = readdir,
    remove = rm,
    write = writeFile,
    execute = promisify(execFile),
    log = console.log,
    errorLog = console.error,
    exit = process.exit,
    execPath = process.execPath,
  } = options;
  const requiredEnv = (name) => {
    const value = environment[name];
    if (!value) throw new Error(`missing required environment variable ${name}`);
    return value;
  };

  if (!argv.includes("--force")) {
    errorLog("WARNING: reset-default removes the published repository and generated metadata.");
    errorLog("It also wipes conductor checkpoints and build workspaces.");
    errorLog(`Lane ccaches stay unless RESET_CLEAR_CCACHE=1 is set.`);
    errorLog("Run with --force only when you intend to restore seed state.");
    errorLog("");
    errorLog("Required configuration is supplied through environment variables:");
    errorLog(`  RESET_PUBLICATION_ROOT=/path/to/publication-root`);
    errorLog(`  RESET_WORKSPACE_ROOT=/path/to/workspace-root`);
    errorLog(`  RESET_CONDUCTOR_ROOT=/path/to/conductor-state`);
    errorLog(`  RESET_CLEAR_CCACHE=1  # optional: remove all six lane caches`);
    errorLog("");
    errorLog("Example:");
    errorLog(`  RESET_PUBLICATION_ROOT=/path/to/publication-root \\`);
    errorLog(`  RESET_WORKSPACE_ROOT=/path/to/workspace-root \\`);
    errorLog(`  RESET_CONDUCTOR_ROOT=/path/to/conductor-state \\`);
    errorLog(`  RESET_CLEAR_CCACHE=1 \\`);
    errorLog("  node bin/reset-default.mjs --force");
    exit(2);
    return;
  }

  const publicationRoot = requiredEnv("RESET_PUBLICATION_ROOT");
  const workspaceRoot = requiredEnv("RESET_WORKSPACE_ROOT");
  const conductorRoot = requiredEnv("RESET_CONDUCTOR_ROOT");
  const clearCcache = environment.RESET_CLEAR_CCACHE === "1";
  const laneIds = new Set([
    "epel10-stable",
    "epel10-rolling",
    "debian-stable",
    "debian-rolling",
    "ubuntu-stable",
    "ubuntu-rolling",
  ]);

  async function removeChildren(directory, keep = new Set()) {
    for (const entry of await list(directory, { withFileTypes: true })) {
      if (!keep.has(entry.name))
        await remove(`${directory}/${entry.name}`, { recursive: true, force: true });
    }
  }

  async function copySeedMetadata(source, destination) {
    const value = JSON.parse(await read(source, "utf8"));
    await write(destination, `${JSON.stringify(withMetadataVersion(value), null, 2)}\n`);
  }

  await execute("systemctl", ["stop", "gluster-packaging.timer"]);
  const active = await execute("systemctl", ["is-active", "gluster-packaging.service"]).catch(
    () => ({
      stdout: "inactive\n",
    }),
  );
  if (active.stdout.trim() === "active")
    throw new Error("conductor is active; stop it before using reset-default");

  await removeChildren(`${publicationRoot}/.generations`, new Set(["seed"]));
  await makeDirectory(`${publicationRoot}/.generations/seed`, { recursive: true });
  await copySeedMetadata(
    `${repoRoot}/templates/generation.seed.json`,
    `${publicationRoot}/.generations/seed/generation.json`,
  );
  for (const name of ["el10", "debian", "ubuntu", "metadata"])
    await remove(`${publicationRoot}/${name}`, { recursive: true, force: true });
  await makeDirectory(`${publicationRoot}/metadata`, { recursive: true });
  await copySeedMetadata(
    `${repoRoot}/templates/catalog.seed.json`,
    `${publicationRoot}/metadata/catalog.json`,
  );
  await copySeedMetadata(
    `${repoRoot}/templates/active-generation.seed.json`,
    `${publicationRoot}/metadata/active-generation.json`,
  );
  await copySeedMetadata(
    `${repoRoot}/templates/conductor-state.seed.json`,
    `${publicationRoot}/metadata/conductor-state.json`,
  );
  await execute(execPath, [
    `${repoRoot}/bin/generate-repository-index.mjs`,
    "--root",
    publicationRoot,
  ]);
  await copy(`${repoRoot}/templates/glusterfs-el10.repo`, `${publicationRoot}/glusterfs-el10.repo`);
  await copy(
    `${repoRoot}/artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER`,
    `${publicationRoot}/keys/RPM-GPG-KEY-ELIWARE-GLUSTER`,
  );

  const workspaceConductorRoot = `${workspaceRoot}/conductor`;
  const workspaceLanesRoot = `${workspaceConductorRoot}/workspaces`;
  await makeDirectory(workspaceLanesRoot, { recursive: true });
  await removeChildren(workspaceRoot, new Set(["conductor"]));
  await removeChildren(workspaceConductorRoot, new Set(["workspaces"]));
  for (const entry of await list(workspaceLanesRoot, {
    withFileTypes: true,
  })) {
    const laneRoot = `${workspaceLanesRoot}/${entry.name}`;
    if (!entry.isDirectory() || !laneIds.has(entry.name)) {
      await remove(laneRoot, { recursive: true, force: true });
      continue;
    }
    await removeChildren(laneRoot, clearCcache ? new Set() : new Set(["ccache"]));
  }
  await makeDirectory(conductorRoot, { recursive: true });
  await removeChildren(conductorRoot);
  await write(
    `${conductorRoot}/state.json`,
    `${JSON.stringify({ metadata_version: METADATA_VERSION, schema: 1, checkpoints: {}, runs: [] }, null, 2)}\n`,
  );

  await execute("systemctl", ["enable", "gluster-packaging.timer"]);
  await execute("systemctl", ["reset-failed", "gluster-packaging.service"]);
  log(
    `Seed state restored. The conductor remains stopped. Lane ccache was ${clearCcache ? "cleared" : "preserved"}.`,
  );
}
