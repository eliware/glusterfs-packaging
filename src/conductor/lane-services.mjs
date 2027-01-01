import { createReadStream } from "node:fs";
import { default as attachPublishedPackageCheckpoint } from "../package/validation/attach-checkpoint.mjs";
import findPublishedPackage from "./published-package.mjs";
import writePackageProvenance from "./write/package-provenance.mjs";
import prepareLanePackage from "./prepare-lane/package.mjs";
import completeLanePackage from "./complete/lane/package.mjs";
import publishLanePackage from "./publish-lane-package.mjs";
import finishLaneResult from "./finish-lane-result.mjs";
import createStageCheckpoints from "./stage/checkpoints.mjs";
import createPublicationQueue from "./publication-queue.mjs";
import runConductorLane from "./run/lane.mjs";
import runLanePackage from "./run/lane/package.mjs";
import createPackagePaths from "./package/paths.mjs";
import createLaneProvenanceWriters from "./provenance-writers.mjs";
import createPackageSmokeRunner from "./package-smoke-runner.mjs";
import runPackageJob from "./run/package/job.mjs";
import writeCandidateManifest from "../candidate-readiness/write.mjs";
import signBuildProof from "../sign/build-proof.mjs";
import verifyBuildProof from "../verify/build-proof.mjs";

export default function createLaneServices() {
  return {
    attachPublishedPackageCheckpoint,
    findPublishedPackage,
    writePackageProvenance,
    prepareLanePackage,
    completeLanePackage,
    publishLanePackage,
    finishLaneResult,
    createStageCheckpoints,
    createPublicationQueue,
    runConductorLane,
    runLanePackage,
    createPackagePaths,
    createLaneProvenanceWriters,
    createPackageSmokeRunner,
    runPackageJob,
    writeCandidateManifest,
    signBuildProof,
    verifyBuildProof,
    openFile: createReadStream,
  };
}
