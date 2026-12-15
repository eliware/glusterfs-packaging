import path from "node:path";
import { runInteractive } from "../lib.mjs";

export default async function syncRamCache({
  workspace = "/workspace",
  cacheDisk = "/cache-disk",
  execute = runInteractive,
}) {
  await execute("rsync", ["-a", "--delete", `${path.join(workspace, "ccache")}/`, `${cacheDisk}/`]);
}
