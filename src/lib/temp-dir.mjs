import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
export default async function tempDir(prefix = "gluster-packaging-") {
  return mkdtemp(path.join(process.env.CONDUCTOR_SCRATCH_ROOT || os.tmpdir(), prefix));
}
