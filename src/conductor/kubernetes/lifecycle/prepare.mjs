import { createHash } from "node:crypto";
import listFiles from "../../../candidate-readiness/files.mjs";
export default async function prepare({ environment, stage, repoDir, candidateDir, make, copy }) {
  const pinned = await stage({ environment, repoDir });
  await make(candidateDir, { recursive: true });
  await copy(repoDir, candidateDir, { recursive: true });
  const digest = createHash("sha256")
    .update(JSON.stringify(await listFiles(candidateDir)))
    .digest("hex");
  return { pinned, candidateDigest: "sha256:" + digest };
}
