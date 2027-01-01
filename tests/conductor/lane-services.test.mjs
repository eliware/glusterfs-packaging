import { test, expect } from "@jest/globals";
import createLaneServices from "../../src/conductor/lane-services.mjs";

test("provides the collaborators required by conductor lanes", () => {
  const services = createLaneServices();
  expect(Object.keys(services)).toEqual([
    "attachPublishedPackageCheckpoint",
    "findPublishedPackage",
    "writePackageProvenance",
    "prepareLanePackage",
    "completeLanePackage",
    "publishLanePackage",
    "finishLaneResult",
    "createStageCheckpoints",
    "createPublicationQueue",
    "runConductorLane",
    "runLanePackage",
    "createPackagePaths",
    "createLaneProvenanceWriters",
    "createPackageSmokeRunner",
    "runPackageJob",
    "writeCandidateManifest",
    "signBuildProof",
    "verifyBuildProof",
    "openFile",
  ]);
  expect(Object.values(services).every((service) => typeof service === "function")).toBe(true);
});
