import { createReadStream } from "node:fs";
import { default as attachPublishedPackageCheckpoint } from "../package/validation/attach-checkpoint.mjs";
import { default as mergePackageValidation } from "../package/validation/merge/validation.mjs";
import { default as packageCandidateForPublication } from "../package/validation/candidate-for-publication.mjs";
import { default as packageSmoke2Complete } from "../package/validation/complete.mjs";
import runPackageSmoke2 from "../package/lane.mjs";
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
import createKubernetesClient from "./kubernetes/client.mjs";
import runKubernetesSmokeJob from "./kubernetes/run-smoke-job.mjs";
import createPackageSmokeRunner from "./package-smoke-runner.mjs";
import runPackageJob from "./run/package/job.mjs";
import createPackageBuildContext from "./package/build-context.mjs";
import writeCandidateManifest from "../candidate-readiness/write.mjs";
import signBuildProof from "../sign/build-proof.mjs";
import verifyBuildProof from "../verify/build-proof.mjs";

export default function createLaneServices() {
  return {
    attachPublishedPackageCheckpoint,
    mergePackageValidation,
    packageCandidateForPublication,
    packageSmoke2Complete,
    runPackageSmoke2,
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
    createKubernetesClient,
    runKubernetesSmokeJob,
    createPackageSmokeRunner,
    runPackageJob,
    createPackageBuildContext,
    writeCandidateManifest,
    signBuildProof,
    verifyBuildProof,
    openFile: createReadStream,
  };
}
