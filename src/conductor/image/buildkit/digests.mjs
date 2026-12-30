import recordBuildLog from "./log.mjs";
import { createHash } from "node:crypto";

async function hashFile(file, openFile) {
  const digest = createHash("sha256");
  let size = 0;
  for await (const chunk of openFile(file)) {
    size += chunk.length;
    digest.update(chunk);
  }
  return { size, sha256: digest.digest("hex") };
}

export default async function imageDigests({ output, openFile, logFile, read, write }) {
  const outputFile = await hashFile(output, openFile);
  const logsDigest = await recordBuildLog({ logFile, read, write });
  return { outputFile, logsDigest };
}
