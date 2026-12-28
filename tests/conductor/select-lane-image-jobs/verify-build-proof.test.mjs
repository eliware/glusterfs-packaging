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

test.each([undefined, "actions", "unknown"])(
  "rejects a pending image result with provider %s",
  async (provider) => {
    const result = pending({ build: provider ? { provider } : {} });
    await expect(
      verifyPendingImageBuild({
        pendingResult: result,
        readFile: async () => JSON.stringify(result.build),
        run: jest.fn(),
        verifyBuildProof: jest.fn(),
      }),
    ).rejects.toThrow("no supported BuildKit provider");
  },
);
