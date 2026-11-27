import { expect, jest, test } from "@jest/globals";
import publishCandidatePackages from "../../../../src/publish/candidate/package/artifacts.mjs";

const createOptions = (overrides = {}) => {
  const calls = [];
  const options = {
    candidate: "candidate-1",
    containerValidationFile: "/candidate/container.json",
    copyOptional: jest.fn(async (...args) => calls.push(["copyOptional", ...args])),
    copyProvenance: jest.fn(async (...args) => calls.push(["copyProvenance", ...args])),
    copyRelease: jest.fn(async (_source, relative) => `/generation/${relative}`),
    debRoot: "",
    env: (_name, fallback) => fallback,
    exists: jest.fn(async () => true),
    mode: "stable",
    readdir: jest.fn(async (directory) =>
      directory === "/debs" ? ["debian"] : directory.endsWith("debian") ? ["bookworm"] : ["amd64"],
    ),
    releaseTarget: (value) => `/publish/${value}`,
    rpmDir: "/candidate/rpm",
    switchTarget: jest.fn(async (...args) => calls.push(["switch", ...args])),
    version: "1.2",
    ...overrides,
  };
  return { calls, options };
};

test("publishes stable RPM and DEB candidates", async () => {
  const { calls, options } = createOptions({ debRoot: "/debs" });
  await expect(publishCandidatePackages(options)).resolves.toBe("/candidate/rpm/validation.json");
  expect(options.copyRelease).toHaveBeenCalledTimes(2);
  expect(options.switchTarget).toHaveBeenCalledTimes(4);
  expect(calls.some(([name]) => name === "copyProvenance")).toBe(true);
});

test("publishes previews and skips missing DEB paths", async () => {
  const { options } = createOptions({
    debRoot: "/missing",
    env: (name, fallback) => (name === "VALIDATION_FILE" ? "/provided/validation.json" : fallback),
    exists: jest.fn(async (value) => value === "/missing"),
    mode: "preview",
    rpmDir: "",
  });
  await expect(publishCandidatePackages(options)).resolves.toBe("/provided/validation.json");
  expect(options.copyRelease).not.toHaveBeenCalled();
});

test("skips absent DEB distribution and package paths", async () => {
  const exists = jest.fn(async (value) => value === "/debs");
  const { options } = createOptions({
    debRoot: "/debs",
    exists,
    mode: "preview",
    rpmDir: "",
    readdir: jest.fn(async (directory) => (directory === "/debs" ? ["debian"] : [])),
  });
  await publishCandidatePackages(options);
  expect(options.copyRelease).not.toHaveBeenCalled();
});

test("publishes preview RPM and DEB targets with a supplied validation file", async () => {
  const { calls, options } = createOptions({
    containerValidationFile: "/candidate/container-validation.json",
    debRoot: "/debs",
    env: (name, fallback) => (name === "VALIDATION_FILE" ? "/provided/validation.json" : fallback),
    mode: "preview",
  });
  await expect(publishCandidatePackages(options)).resolves.toBe("/provided/validation.json");
  expect(options.copyRelease).toHaveBeenCalledWith(
    "/candidate/rpm",
    "el10/x86_64/previews/candidate-1",
  );
  expect(options.copyRelease).toHaveBeenCalledWith(
    "/debs/debian/bookworm/amd64/1.2",
    "debian/bookworm/amd64/previews/candidate-1",
  );
  expect(calls.filter(([name]) => name === "switch")).toHaveLength(2);
  expect(calls.filter(([name]) => name === "copyOptional")).toHaveLength(3);
});

test("skips DEB copies when the root or package payload is absent", async () => {
  const missingRoot = createOptions({
    debRoot: "/missing",
    exists: jest.fn(async () => false),
    rpmDir: "",
  });
  await publishCandidatePackages(missingRoot.options);
  expect(missingRoot.options.readdir).not.toHaveBeenCalled();

  const missingPayload = createOptions({
    debRoot: "/debs",
    exists: jest.fn(async (value) => value !== "/debs/debian/bookworm/amd64/1.2"),
    rpmDir: "",
  });
  await publishCandidatePackages(missingPayload.options);
  expect(missingPayload.options.copyRelease).not.toHaveBeenCalled();
});
