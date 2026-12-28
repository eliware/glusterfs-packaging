import { expect, jest, test } from "@jest/globals";
import verifyPendingImageBuild from "../../../src/conductor/select-lane-image-jobs/verify-build-proof.mjs";

const proof = { provider: "buildkit", request_id: "123", attempt: 2 };
const pending = (overrides = {}) => ({
  build: proof,
  build_proof_dir: "/work/proof",
  ...overrides,
});
const dependencies = (readFile = async () => JSON.stringify(proof)) => ({
  pendingResult: pending(),
  readFile,
  run: jest.fn(),
  verifyBuildProof: jest.fn(async () => {}),
});

test("verifies a pending image build proof against its saved result", async () => {
  const input = dependencies();
  await expect(verifyPendingImageBuild(input)).resolves.toBeUndefined();
  expect(input.verifyBuildProof).toHaveBeenCalledWith({
    candidateDir: "/work/proof",
    run: input.run,
  });
});

test.each([
  [pending({ build_proof_dir: "" }), async () => "{}", "no readable signed build proof"],
  [pending(), undefined, "no readable signed build proof"],
  [pending(), async () => "{}", "does not match its result"],
])("rejects invalid saved proof data", async (pendingResult, readFile, message) => {
  await expect(
    verifyPendingImageBuild({
      pendingResult,
      readFile,
      run: jest.fn(),
      verifyBuildProof: jest.fn(),
    }),
  ).rejects.toThrow(message);
});

test("skips verification for a historical image result", async () => {
  const verifyBuildProof = jest.fn();
  await expect(
    verifyPendingImageBuild({
      pendingResult: { build: { provider: "actions" } },
      verifyBuildProof,
    }),
  ).resolves.toBeUndefined();
  expect(verifyBuildProof).not.toHaveBeenCalled();
});
