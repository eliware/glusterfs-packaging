import { test, expect, jest } from "@jest/globals";
import recordImageSuccess from "../../../../src/conductor/record/image/success.mjs";

test("records an image checkpoint and sends its notification", async () => {
  const checkpoint = { images: {} };
  const images = [];
  const saveStageCheckpoint = jest.fn(async () => {});
  const notifyConductor = jest.fn(async () => {});
  const resultImage = { image: "repo:tag", digest: "sha256:123" };
  const result = await recordImageSuccess({
    lane: { id: "lane1" },
    value: {
      distribution: "debian",
      imageResult: resultImage,
      imageCheckpoint: { status: "published" },
    },
    checkpoint,
    images,
    saveStageCheckpoint,
    log: jest.fn(),
    notifyConductor,
  });
  expect(result).toEqual({
    checkpoint: { images: { debian: { status: "published" } } },
    images: [resultImage],
  });
  expect(saveStageCheckpoint).toHaveBeenCalledTimes(1);
  expect(notifyConductor).toHaveBeenCalledTimes(1);
});
