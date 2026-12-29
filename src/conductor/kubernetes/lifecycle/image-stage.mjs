import createLifecycleCandidate from "./candidate.mjs";
import createLifecycleLabels from "./labels.mjs";

export default function createLifecycleImageStage(options = {}) {
  return {
    ...createLifecycleCandidate(options),
    ...createLifecycleLabels(),
  };
}
