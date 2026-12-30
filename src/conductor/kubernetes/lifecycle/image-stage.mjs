import createLifecycleCandidate from "./candidate.mjs";
import getExpectedImageLabels from "./expected-labels.mjs";
import recordImageLabelProof from "./label-proof.mjs";

export default function createLifecycleImageStage(options = {}) {
  return {
    ...createLifecycleCandidate(options),
    getExpectedImageLabels,
    recordImageLabelProof,
  };
}
