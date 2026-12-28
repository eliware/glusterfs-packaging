import { expect, jest, test } from "@jest/globals";
import recoverPendingImagePublication from "../../../src/conductor/select-lane-image-jobs/pending-publication.mjs";
import createImageResult from "../../../test-fixtures/image-result.mjs";

const lane = { id: "lane1", version: "1", sourceCommit: "a".repeat(40) };
const result = createImageResult({
  lane,
  distribution: "debian",
  repositoryName: "gluster-debian",
  provider: null,
});

test("rejects a pending publication with no direct build provider", async () => {
  const run = jest.fn();
  await expect(
    recoverPendingImagePublication({
      pendingPublication: { result },
      expectedImage: result.image,
      runId: result.run_id,
      lane,
      distribution: "debian",
      packagingCommit: result.packaging_commit,
      env: (_name, fallback) => fallback,
      run,
      readFile: jest.fn(),
    }),
  ).rejects.toThrow("no supported BuildKit provider");
  expect(run).not.toHaveBeenCalled();
});
