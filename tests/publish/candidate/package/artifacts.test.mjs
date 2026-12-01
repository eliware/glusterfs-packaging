import { expect, jest, test } from "@jest/globals";
import publishCandidatePackages from "../../../../src/publish/candidate/package/artifacts.mjs";

test("coordinates RPM and Debian package publication", async () => {
  const copied = [];
  const options = {
    candidate: "candidate-1",
    containerValidationFile: "/candidate/container.json",
    copyOptional: jest.fn(async () => {}),
    copyProvenance: jest.fn(async () => {}),
    copyRelease: jest.fn(async (_source, relative) => {
      copied.push(relative);
      return `/generation/${relative}`;
    }),
    debRoot: "/debs",
    env: (_name, fallback) => fallback,
    exists: jest.fn(async () => true),
    mode: "stable",
    readdir: jest.fn(async (directory) =>
      directory === "/debs" ? ["debian"] : directory.endsWith("debian") ? ["bookworm"] : ["amd64"],
    ),
    releaseTarget: (value) => `/publish/${value}`,
    rpmDir: "/candidate/rpm",
    switchTarget: jest.fn(async () => {}),
    version: "1.2",
  };
  await expect(publishCandidatePackages(options)).resolves.toBe("/candidate/rpm/validation.json");
  expect(copied).toEqual(["el10/x86_64/1.2", "debian/bookworm/amd64/1.2"]);
});

test("supports RPM-only, DEB-only, and empty publication inputs", async () => {
  const options = {
    candidate: "candidate-1",
    containerValidationFile: "",
    copyOptional: jest.fn(async () => {}),
    copyProvenance: jest.fn(async () => {}),
    copyRelease: jest.fn(async () => "/generation/release"),
    debRoot: "",
    env: (_name, fallback) => fallback,
    exists: jest.fn(async () => true),
    mode: "preview",
    readdir: jest.fn(async (directory) =>
      directory === "/debs" ? ["debian"] : directory.endsWith("debian") ? ["bookworm"] : ["amd64"],
    ),
    releaseTarget: (value) => `/publish/${value}`,
    rpmDir: "",
    switchTarget: jest.fn(async () => {}),
    version: "1.2",
  };
  await publishCandidatePackages(options);
  options.rpmDir = "/candidate/rpm";
  options.debRoot = "";
  await publishCandidatePackages(options);
  options.rpmDir = "";
  options.debRoot = "/debs";
  await publishCandidatePackages(options);
});
