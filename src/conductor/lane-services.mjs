import {
  attachPublishedPackageCheckpoint,
  mergePackageValidation,
  packageCandidateForPublication,
  packageSmoke2Complete,
} from "../package/validation.mjs";
import runPackageSmoke2 from "../package/lane.mjs";
import logPlannedImages from "./image/plan.mjs";
import createLaneImageRecorder from "../conductor/lane.mjs";
import findPublishedPackage from "./published-package.mjs";
import writePackageProvenance from "./write/package-provenance.mjs";
import writeImageProvenance from "./write/image/provenance.mjs";
import writeImageFailureProvenance from "./write/image/failure-provenance.mjs";
import dispatchLaneWorkflow from "./dispatch-lane-workflow.mjs";
import prepareLanePackage from "./prepare-lane/package.mjs";
import completeLanePackage from "./complete/lane/package.mjs";
import publishLanePackage from "./publish-lane-package.mjs";
import createImageWorkflowFields from "./image/workflow-fields.mjs";
import runLocalImageBuild from "./run/local-image-build.mjs";
import completeLaneImage from "./complete/lane/image.mjs";
import recordLaneImageResults from "./record-lane-image-results.mjs";
import finishLaneResult from "./finish-lane-result.mjs";
import prepareLaneImagePublication from "./prepare-lane/image-publication.mjs";
import selectLaneImageJobs from "./select-lane-image-jobs.mjs";
import runLaneImages from "./run/lane/images.mjs";
import createStageCheckpoints from "./stage/checkpoints.mjs";
import createPublicationQueue from "./publication-queue.mjs";
import runConductorLane from "./run/lane.mjs";
import runLanePackage from "./run/lane/package.mjs";
import createPackagePaths from "./package-paths.mjs";
import createLaneProvenanceWriters from "./provenance-writers.mjs";
import { imageTargetsForLane } from "../lane-config.mjs";

export default function createLaneServices() {
  return {
    attachPublishedPackageCheckpoint,
    mergePackageValidation,
    packageCandidateForPublication,
    packageSmoke2Complete,
    runPackageSmoke2,
    logPlannedImages,
    createLaneImageRecorder,
    findPublishedPackage,
    writePackageProvenance,
    writeImageProvenance,
    writeImageFailureProvenance,
    dispatchLaneWorkflow,
    prepareLanePackage,
    completeLanePackage,
    publishLanePackage,
    createImageWorkflowFields,
    runLocalImageBuild,
    completeLaneImage,
    recordLaneImageResults,
    finishLaneResult,
    prepareLaneImagePublication,
    selectLaneImageJobs,
    runLaneImages,
    createStageCheckpoints,
    createPublicationQueue,
    runConductorLane,
    runLanePackage,
    createPackagePaths,
    createLaneProvenanceWriters,
    imageTargetsForLane,
  };
}
