import { createReadStream } from "node:fs";
import { default as attachPublishedPackageCheckpoint } from "../package/validation/attach-checkpoint.mjs";
import { default as mergePackageValidation } from "../package/validation/merge/validation.mjs";
import { default as packageCandidateForPublication } from "../package/validation/candidate-for-publication.mjs";
import { default as packageSmoke2Complete } from "../package/validation/complete.mjs";
import runPackageSmoke2 from "../package/lane.mjs";
import logPlannedImages from "./image/plan.mjs";
import createLaneImageRecorder from "../conductor/lane.mjs";
import findPublishedPackage from "./published-package.mjs";
import writePackageProvenance from "./write/package-provenance.mjs";
import writeImageProvenance from "./write/image/provenance.mjs";
import writeImageFailureProvenance from "./write/image/failure-provenance.mjs";
import prepareLanePackage from "./prepare-lane/package.mjs";
import completeLanePackage from "./complete/lane/package.mjs";
import publishLanePackage from "./publish-lane-package.mjs";
import createImageWorkflowFields from "./image/workflow-fields.mjs";
import runLocalImageBuild from "./run/local-image-build.mjs";
import completeLaneImage from "./complete/lane/image.mjs";
import recordLaneImageResults from "./record/lane-image-results.mjs";
import finishLaneResult from "./finish-lane-result.mjs";
import prepareLaneImagePublication from "./prepare-lane/image-publication.mjs";
import selectLaneImageJobs from "./select-lane-image-jobs.mjs";
import runLaneImages from "./run/lane/images.mjs";
import createStageCheckpoints from "./stage/checkpoints.mjs";
import createPublicationQueue from "./publication-queue.mjs";
import runConductorLane from "./run/lane.mjs";
import runLanePackage from "./run/lane/package.mjs";
import createPackagePaths from "./package/paths.mjs";
import createLaneProvenanceWriters from "./provenance-writers.mjs";
import { default as imageTargetsForLane } from "../lane-config/image-targets.mjs";
import createKubernetesClient from "./kubernetes/client.mjs";
import runKubernetesSmokeJob from "./kubernetes/run-smoke-job.mjs";
import createPackageSmokeRunner from "./package-smoke-runner.mjs";
import runPackageBuildKit from "./run/package/buildkit.mjs";
import createPackageBuildContext from "./package/build-context.mjs";
import runBuildctl from "./workers/buildctl.mjs";
import writeCandidateManifest from "../candidate-readiness/write.mjs";
import signBuildProof from "../sign/build-proof.mjs";
import verifyBuildProof from "../verify/build-proof.mjs";
import createImageBuildContext from "./image/buildkit/context.mjs";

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
    createKubernetesClient,
    runKubernetesSmokeJob,
    createPackageSmokeRunner,
    runPackageBuildKit,
    createPackageBuildContext,
    runBuildctl,
    writeCandidateManifest,
    signBuildProof,
    verifyBuildProof,
    openFile: createReadStream,
    createImageBuildContext,
  };
}
