import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
export default async function tempDir(prefix = "gluster-packaging-") {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}
