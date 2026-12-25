import { createHash } from "node:crypto";
import readCandidateArchive from "../read-candidate-archive.mjs";
import extractCandidateArchive from "./extract-candidate-archive.mjs";

export default async function acceptWorkflowCandidate({
  downloaded,
  run,
  requestId,
  workflowRevision,
  conductorRevision,
  builderImage,
  lane,
  candidateDir,
  mkdir,
  readFile,
  writeFile,
  readdir,
}) {
  const archiveDigest = createHash("sha256").update(downloaded.bytes).digest("hex");
  if (downloaded.artifact.digest !== `sha256:${archiveDigest}`)
    throw new Error("GitHub Actions artifact digest does not match the downloaded archive");
  const verified = readCandidateArchive({
    bytes: downloaded.bytes,
    expected: {
      request_id: requestId,
      lane: lane.id,
      source_commit: lane.sourceCommit,
      workflow_revision: workflowRevision,
      conductor_revision: conductorRevision,
      builder_image: builderImage,
      run_id: String(run.id),
      attempt: run.run_attempt,
    },
  });
  await extractCandidateArchive({
    candidateDir,
    entries: verified.entries,
    mkdir,
    readFile,
    writeFile,
    readdir,
  });
  return `sha256:${archiveDigest}`;
}
