import { test, expect } from "@jest/globals";
import createLaneServices from "../../src/conductor/lane-services.mjs";

test("provides the collaborators required by conductor lanes", () => {
  const services = createLaneServices();
  expect(Object.keys(services)).toEqual([
    "attachPublishedPackageCheckpoint",
    "mergePackageValidation",
    "packageCandidateForPublication",
    "packageSmoke2Complete",
    "runPackageSmoke2",
    "logPlannedImages",
    "createLaneImageRecorder",
    "findPublishedPackage",
    "writePackageProvenance",
    "writeImageProvenance",
    "writeImageFailureProvenance",
    "prepareLanePackage",
    "completeLanePackage",
    "publishLanePackage",
    "createImageWorkflowFields",
    "runLocalImageBuild",
    "completeLaneImage",
    "recordLaneImageResults",
    "finishLaneResult",
    "prepareLaneImagePublication",
    "selectLaneImageJobs",
    "runLaneImages",
    "createStageCheckpoints",
    "createPublicationQueue",
    "runConductorLane",
    "runLanePackage",
    "createPackagePaths",
    "createLaneProvenanceWriters",
    "imageTargetsForLane",
    "createKubernetesClient",
    "runKubernetesSmokeJob",
    "createPackageSmokeRunner",
    "runPackageBuildKit",
    "createPackageBuildContext",
    "runBuildctl",
    "writeCandidateManifest",
    "signBuildProof",
    "verifyBuildProof",
    "openFile",
    "createImageBuildContext",
  ]);
  expect(Object.values(services).every((service) => typeof service === "function")).toBe(true);
});
