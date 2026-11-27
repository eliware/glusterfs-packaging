import { EPEL_IMAGE_TARGETS } from "./targets.mjs";
export default function imageTargetsForLane(lane) {
  if (lane.format === "rpm")
    return (lane.imageTargets || EPEL_IMAGE_TARGETS).map(
      ({ distribution, baseKey, repositoryName }) => [distribution, baseKey, repositoryName],
    );
  return lane.distribution === "debian"
    ? [["debian", "debian", "debian12-gluster"]]
    : [["ubuntu", "ubuntu", "ubuntu24-gluster"]];
}
