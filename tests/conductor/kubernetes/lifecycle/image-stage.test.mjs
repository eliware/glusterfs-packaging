import { expect, test } from "@jest/globals";
import createLifecycleImageStage from "../../../../src/conductor/kubernetes/lifecycle/image-stage.mjs";

test("combines candidate and label operations for the lifecycle", () => {
  expect(createLifecycleImageStage()).toEqual({
    getCandidateDigest: expect.any(Function),
    stageCandidateImage: expect.any(Function),
    getExpectedImageLabels: expect.any(Function),
    recordImageLabelProof: expect.any(Function),
  });
});
