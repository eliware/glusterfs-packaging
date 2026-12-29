import { createHash } from "node:crypto";
import defaultListCandidateFiles from "../../../candidate-readiness/files.mjs";

export default function createLifecycleCandidate({
  listCandidateFiles = defaultListCandidateFiles,
} = {}) {
  function stageCandidateImage({ stage, image, repoDir, requestId, environment, expectedLabels }) {
    return stage({ image, repoDir, requestId, environment, expectedLabels });
  }

  async function getCandidateDigest({ repoDir, candidateDir, pinned, stage }) {
    if (stage === "smoke-3" || !repoDir) return pinned.split("@")[1];
    return `sha256:${createHash("sha256")
      .update(JSON.stringify(await listCandidateFiles(candidateDir)))
      .digest("hex")}`;
  }

  return { getCandidateDigest, stageCandidateImage };
}
