import { EPEL_IMAGE_TARGETS } from "./targets.mjs";
import imageTargetsForLane from "./image-targets.mjs";
export default function hasRequiredImageFailure(lane, failures = []) {
  const configuredRpmTargets =
    lane.imageTargets || (lane.format === "rpm" ? EPEL_IMAGE_TARGETS : null);
  const required = new Set(
    configuredRpmTargets
      ? configuredRpmTargets
          .filter((target) => target.required)
          .map((target) => target.distribution)
      : imageTargetsForLane(lane).map(([distribution]) => distribution),
  );
  return failures.some((failure) => required.has(failure.distribution));
}
