import execute from "../../../../src/conductor/package/jobs/execute.mjs";
import build from "../../../../src/conductor/run/package/job.mjs";
import prepare from "../../../../src/conductor/prepare-lane/package.mjs";
import { test, expect, jest } from "@jest/globals";
import { fixture, source } from "../../../../test-fixtures/gluster.mjs";
import runConductor from "../../../../src/conductor.mjs";
import { config } from "../../../../test-fixtures/gluster.mjs";

test("requires independent configuration and accessible roots", () => {
  const { verifyStorage, environment, files } = fixture();
  expect(verifyStorage()).toBe(source);
  files.accessSync.mockImplementation(() => {
    throw new Error("EACCES");
  });
  expect(verifyStorage).toThrow("EACCES");
  for (const value of [undefined, "", " /volume", "fixture:/volume\n"]) {
    environment.GLUSTER_EXPECTED_SOURCE = value;
    expect(verifyStorage).toThrow("GLUSTER_EXPECTED_SOURCE");
  }
});

test("stops before initialization or recovery can write", async () => {
  const { rows, verifyStorage } = fixture();
  rows[1] = rows[1].replace(source, "other:/volume");
  const write = jest.fn();
  await expect(
    runConductor({
      verifyStorage,
      readConductorOptions: () => ({ config, dryRun: false }),
      mkdir: write,
      acquireRunLock: write,
      resolveRunContext: write,
      createLaneExecution: write,
      finalizePublication: write,
    }),
  ).rejects.toThrow("Gluster mount");
  expect(write).not.toHaveBeenCalled();
});

test("rejects missing trusted configuration before setup, dispatch or reuse", async () => {
  const previous = process.env;
  const write = jest.fn();
  const pending = { status: "publication-ready", build: {}, candidate_run_id: "123" };
  const options = {
    previousCheckpoint: { package_candidate: pending },
    publishedPackage: write,
    mkdir: write,
    run: write,
    recordPendingBuild: write,
    signBuildProof: write,
  };
  try {
    process.env = {};
    for (const fn of [prepare, build, execute])
      await expect(fn(options)).rejects.toThrow("GLUSTER_EXPECTED_SOURCE");
    expect(write).not.toHaveBeenCalled();
  } finally {
    process.env = previous;
  }
});
test("requires exact markers and a dedicated RAM disk", () => {
  const { files, verifyStorage, rows } = fixture();
  const stat = files.lstatSync;
  files.lstatSync = () => ({ isFile: () => false });
  expect(verifyStorage).toThrow("marker");
  files.lstatSync = stat;
  rows.pop();
  expect(verifyStorage).toThrow("tmpfs");
});
