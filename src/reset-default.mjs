#!/usr/bin/env node
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import path from "node:path";
import restorePublication from "./reset/publication.mjs";
import resetWorkspaces from "./reset/workspaces.mjs";
import resetConductorState from "./reset/conductor-state.mjs";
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
  await execute("systemctl", ["stop", "gluster-packaging.timer"]);
  const active = await execute("systemctl", ["is-active", "gluster-packaging.service"]).catch(
    () => ({
      stdout: "inactive\n",
    }),
  );
  if (active.stdout.trim() === "active")
    throw new Error("conductor is active; stop it before using reset-default");

  await restorePublication({
    publicationRoot,
    repoRoot,
    execPath,
    list,
    remove,
    makeDirectory,
    read,
    write,
    execute,
    copy,
  });
  await resetWorkspaces({ workspaceRoot, clearCcache, makeDirectory, list, remove });
  await resetConductorState({ conductorRoot, makeDirectory, list, remove, write });
  await execute("systemctl", ["enable", "gluster-packaging.timer"]);
  await execute("systemctl", ["reset-failed", "gluster-packaging.service"]);
  log(
    `Seed state restored. The conductor remains stopped. Lane ccache was ${clearCcache ? "cleared" : "preserved"}.`,
  );
}
