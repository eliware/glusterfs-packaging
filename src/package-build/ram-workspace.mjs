import path from "node:path";
import { copyFile, mkdir } from "node:fs/promises";
import { default as exists } from "../lib/exists.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";

export default async function stageRamWorkspace({
  format,
  sourceCommit,
  upstream,
  checkout = "/checkout",
  cacheDisk = "/cache-disk",
  workspace = "/workspace",
  seed = "/seed",
  has = exists,
  makeDirectory = mkdir,
  copy = copyFile,
  execute = runInteractive,
  read = run,
}) {
  if (!["rpm", "deb"].includes(format)) throw new Error("PACKAGE_FORMAT must be rpm or deb");
  if (!sourceCommit) throw new Error("SOURCE_COMMIT is required");
  const git = (args) => execute("git", ["-C", checkout, ...args]);
  const hasRepository = await has(path.join(checkout, ".git"));
  if (!hasRepository) {
    await execute("git", ["init", checkout]);
    await git(["remote", "add", "origin", upstream]);
  }
  const current = hasRepository
    ? (await read("git", ["-C", checkout, "rev-parse", "HEAD"], { capture: true })).stdout.trim()
    : "";
  if (current !== sourceCommit) {
    await git(["fetch", "--depth", "1", "origin", sourceCommit]);
    await git(["reset", "--hard", "FETCH_HEAD"]);
    await git(["clean", "-fdx"]);
  }
  const destination = path.join(workspace, format === "rpm" ? "source-main" : "source");
  const cache = path.join(workspace, "ccache");
  await makeDirectory(destination, { recursive: true });
  await makeDirectory(cache, { recursive: true });
  await execute("rsync", ["-a", "--delete", `${checkout}/`, `${destination}/`]);
  await execute("rsync", ["-a", `${cacheDisk}/`, `${cache}/`]);
  const archive = path.join(seed, "debian-packaging.tar.xz");
  if (format === "deb" && (await has(archive)))
    await copy(archive, path.join(workspace, "debian-packaging.tar.xz"));
}
