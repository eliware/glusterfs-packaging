import { test, expect, jest } from "@jest/globals";
import read from "../../../src/conductor/package/read-candidate.mjs";
import { createInput, lane } from "../../../test-fixtures/conductor/package-local.mjs";
import build from "../../../src/conductor/run/package/job.mjs";

test("compares signed proof with the saved build and current conductor", async () => {
  const result = await build(createInput());
  const options = {
    lane,
    candidate: "/work",
    pendingPackage: { candidate_run_id: "555", build: result, validation: result.validation },
    verifyBuildProof: jest.fn(),
    env: () => result.conductor_revision,
    readFile: async (file) => JSON.stringify(file.endsWith("proof.json") ? result.build : result),
  };
  await expect(read(options)).resolves.toMatchObject({ request_id: "123", attempt: 1 });
  for (const changes of [
    { env: () => "e".repeat(40) },
    { pendingPackage: { candidate_run_id: "555", build: result, request_id: "999" } },
    { lane: { ...lane, packageVersion: "other" } },
    { pendingPackage: { build: { ...result, build: {} } } },
  ]) {
    await expect(read({ ...options, ...changes })).rejects.toThrow("proof");
  }
});
test("rejects a legacy result without direct build proof", async () => {
  await expect(
    read({ candidate: "/work", pendingPackage: {}, readFile: async () => "{}" }),
  ).rejects.toThrow("Missing conductor package proof");
});
