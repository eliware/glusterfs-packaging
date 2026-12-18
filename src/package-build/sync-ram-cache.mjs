import path from "node:path";
import { default as runInteractive } from "../lib/run-interactive.mjs";

export default async function syncRamCache({
  workspace = "/workspace",
  cacheDisk = "/cache-disk",
  execute = runInteractive,
}) {
  await execute("rsync", ["-a", "--delete", `${path.join(workspace, "ccache")}/`, `${cacheDisk}/`]);
}
