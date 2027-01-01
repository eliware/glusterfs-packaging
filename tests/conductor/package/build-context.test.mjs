import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import createPackageBuildContext from "../../../src/conductor/package/build-context.mjs";

const sourceRoot = "/checkout/source";
const contextRoot = "/var/tmp/build-context";
const commonInputs = [
  "containers/package-job.sh",
  "containers/save-workspace.sh",
  "bin/build-rpms.mjs",
  "src/python-patch.mjs",
  "patches/python312-version-detection.patch",
  "config/el10-x86_64.env",
  "src/lib",
  "src/package-build/rpms.mjs",
  "src/package-build/rpms",
  "src/package-build/patch.mjs",
  "src/package-build/source",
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
  });
  expect(input.rm).toHaveBeenCalledWith(contextRoot, { recursive: true, force: true });
  expect(input.copied.map(([source]) => path.relative(sourceRoot, source))).toEqual([
    ...commonInputs,
  ]);
  expect(input.copied.every(([, , options]) => options.recursive && !options.force)).toBe(true);
});

test("rejects a retired target before copying files", async () => {
  const input = createInput({ lane: { format: "deb", distribution: "debian" } });
  await expect(createPackageBuildContext(input)).rejects.toThrow("supported lane");
  expect(input.cp).not.toHaveBeenCalled();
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
    "package build context input is missing: containers/package-job.sh",
  );
  expect(missing.cp).not.toHaveBeenCalled();
});

test("rejects a missing shared runner directory", async () => {
  const input = createInput({
    exists: async (file) => file !== path.join(sourceRoot, "src/lib"),
  });
  await expect(createPackageBuildContext(input)).rejects.toThrow(
    "package build context input is missing: src/lib",
  );
  expect(input.cp).not.toHaveBeenCalled();
  expect(input.rm).not.toHaveBeenCalled();
});
