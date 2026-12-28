import { afterAll, test, expect, jest } from "@jest/globals";
import reconcileCatalog from "../../src/conductor/reconcile-catalog.mjs";
import { PACKAGE_CHECKS } from "../../src/validation-schema/checks.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
afterAll(() => jest.useRealTimers());
const root = "/publish";
const passed = {
  checks: Object.fromEntries(PACKAGE_CHECKS.map((check) => [check, { status: "passed" }])),
  repository_integrity: { status: "passed" },
  provenance_verification: { status: "passed" },
  distributions: [
    "centos-stream-10",
    "rocky-10",
    "almalinux-10",
    "oracle-linux-10",
    "debian-bookworm",
    "ubuntu-noble",
  ].map((id) => ({ id, package_core: { status: "passed" } })),
};
const current = {
  metadata_version: 1,
  generated: "old",
  package_format: "multi-platform",
  repository_integrity: {
    status: "passed",
    detail: "stable RPM and DEB repository validations reconciled",
  },
  provenance_verification: {
    status: "passed",
    detail: "stable RPM and DEB provenance validations reconciled",
  },
  distributions: passed.distributions,
};
const makeRead =
  ({ matches = false, failed = false, noDistributions = false } = {}) =>
  async (file) => {
    if (file.endsWith("validation.json")) {
      return JSON.stringify(
        failed
          ? { ...passed, repository_integrity: { status: "failed" }, distributions: [] }
          : noDistributions
            ? { ...passed, distributions: undefined }
            : passed,
      );
    }
    if (file.endsWith("catalog.json"))
      return JSON.stringify(matches ? { stable: { validation: current } } : {});
    return JSON.stringify(matches ? { validation: current } : {});
  };

test("defers when the coordinator cannot load its inputs", async () => {
  const log = jest.fn();
  await expect(
    reconcileCatalog({
      publicationRoot: root,
      metadataVersion: 1,
      readFile: async () => {
        throw new Error("missing");
      },
      atomicWrite: jest.fn(),
      log,
    }),
  ).resolves.toBe(false);
  expect(log).toHaveBeenCalledWith("catalog reconciliation deferred", expect.any(String));
});

test("leaves a current catalog unchanged", async () => {
  const atomicWrite = jest.fn();
  const log = jest.fn();
  await expect(
    reconcileCatalog({
      publicationRoot: root,
      metadataVersion: 1,
      readFile: makeRead({ matches: true }),
      atomicWrite,
      log,
    }),
  ).resolves.toBe(false);
  expect(atomicWrite).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith("catalog validation current");
});

test("repairs catalog validation and marks failed inputs", async () => {
  const atomicWrite = jest.fn(async () => {});
  const log = jest.fn();
  await expect(
    reconcileCatalog({
      publicationRoot: root,
      metadataVersion: 1,
      readFile: makeRead({ failed: true }),
      atomicWrite,
      log,
    }),
  ).resolves.toBe(true);
  expect(atomicWrite).toHaveBeenCalledTimes(2);
  expect(JSON.parse(atomicWrite.mock.calls[0][1]).repository_integrity.status).toBe("failed");
  expect(log).toHaveBeenCalledWith("catalog validation repaired", "0 distributions");
});

test("marks validation records without distribution details as failed", async () => {
  const atomicWrite = jest.fn(async () => {});
  await reconcileCatalog({
    publicationRoot: root,
    metadataVersion: 1,
    readFile: makeRead({ noDistributions: true }),
    atomicWrite,
    log: jest.fn(),
  });
  expect(JSON.parse(atomicWrite.mock.calls[0][1]).repository_integrity.status).toBe("failed");
});

test("rejects missing package checks during reconciliation", async () => {
  const atomicWrite = jest.fn();
  const readFile = makeRead();
  await reconcileCatalog({
    publicationRoot: root,
    metadataVersion: 1,
    readFile: async (file) => {
      const contents = await readFile(file);
      if (!file.endsWith("validation.json")) return contents;
      return JSON.stringify({ ...JSON.parse(contents), checks: {} });
    },
    atomicWrite,
    log: jest.fn(),
  });
  expect(JSON.parse(atomicWrite.mock.calls[0][1]).repository_integrity.status).toBe("failed");
});
