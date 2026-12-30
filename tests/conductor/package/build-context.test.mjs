import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import createPackageBuildContext from "../../../src/conductor/package/build-context.mjs";

const sourceRoot = "/checkout/source";
const contextRoot = "/var/tmp/build-context";
const commonInputs = [
  "containers/workflow-package-build.Dockerfile",
  "containers/package-job.sh",
  "containers/save-workspace.sh",
  "bin/build-ram-package.mjs",
  "bin/build-rpms.mjs",
  "bin/build-debs.mjs",
  "bin/make-apt-repository.mjs",
  "src/python-patch.mjs",
  "patches/python312-version-detection.patch",
  "src/lib",
  "src/package-build",
  "src/make",
  "src/sign/apt",
];
const createInput = (overrides = {}) => {
  const copied = [];
  const inputPaths = new Set([...commonInputs, "config/el10-x86_64.env"]);
  const input = {
    sourceRoot,
    contextRoot,
    lane: { format: "rpm", distribution: "epel10" },
    mkdir: jest.fn(async () => {}),
    cp: jest.fn(async (...args) => copied.push(args)),
    rm: jest.fn(async () => {}),
    exists: jest.fn(async (file) => inputPaths.has(path.relative(sourceRoot, file))),
    copied,
    ...overrides,
  };
  return input;
};

test("copies only package build inputs and selects the lane configuration", async () => {
  const input = createInput();
  await expect(createPackageBuildContext(input)).resolves.toEqual({
    context: contextRoot,
    dockerfile: path.join(contextRoot, "containers/workflow-package-build.Dockerfile"),
  });
  expect(input.rm).toHaveBeenCalledWith(contextRoot, { recursive: true, force: true });
  expect(input.copied.map(([source]) => path.relative(sourceRoot, source))).toEqual([
    ...commonInputs.slice(0, 9),
    "config/el10-x86_64.env",
    ...commonInputs.slice(9),
  ]);
  expect(input.copied.every(([, , options]) => options.recursive && !options.force)).toBe(true);
});

test("selects the matching Debian or Ubuntu build configuration", async () => {
  for (const lane of [
    { format: "deb", distribution: "debian", suite: "bookworm" },
    { format: "deb", distribution: "ubuntu", suite: "noble" },
  ]) {
    const input = createInput({
      lane,
      exists: jest.fn(async () => true),
    });
    await createPackageBuildContext(input);
    expect(input.copied.map(([source]) => path.relative(sourceRoot, source))).toContain(
      `config/${lane.distribution}-${lane.suite}-amd64.env`,
    );
  }
});

test("includes the required patch from the conductor image for every package lane", async () => {
  const lanes = [
    { format: "rpm", distribution: "centos-stream" },
    { format: "rpm", distribution: "rocky" },
    { format: "rpm", distribution: "alma" },
    { format: "rpm", distribution: "oracle" },
    { format: "deb", distribution: "debian", suite: "bookworm" },
    { format: "deb", distribution: "ubuntu", suite: "noble" },
  ];
  for (const lane of lanes) {
    const copied = [];
    await createPackageBuildContext(
      createInput({
        sourceRoot: "/app",
        lane,
        cp: jest.fn(async (...args) => copied.push(args)),
        exists: jest.fn(async () => true),
      }),
    );
    expect(copied.map(([source]) => path.relative("/app", source))).toContain(
      "patches/python312-version-detection.patch",
    );
  }
});

test("rejects unsafe paths, unsupported lanes, and missing inputs before copying", async () => {
  await expect(createPackageBuildContext(createInput({ sourceRoot: "relative" }))).rejects.toThrow(
    "paths must be absolute",
  );
  await expect(
    createPackageBuildContext(createInput({ lane: { format: "other" } })),
  ).rejects.toThrow("supported lane");
  const missing = createInput({ exists: jest.fn(async () => false) });
  await expect(createPackageBuildContext(missing)).rejects.toThrow(
    "package build context input is missing: containers/workflow-package-build.Dockerfile",
  );
  expect(missing.cp).not.toHaveBeenCalled();
});

test.each([
  { format: "rpm" },
  { format: "deb", distribution: "debian", suite: "bookworm" },
  { format: "deb", distribution: "ubuntu", suite: "noble" },
])("rejects a missing shared runner directory for $format $distribution", async (lane) => {
  const input = createInput({
    lane,
    exists: async (file) => file !== path.join(sourceRoot, "src/lib"),
  });
  await expect(createPackageBuildContext(input)).rejects.toThrow(
    "package build context input is missing: src/lib",
  );
  expect(input.cp).not.toHaveBeenCalled();
  expect(input.rm).not.toHaveBeenCalled();
});
