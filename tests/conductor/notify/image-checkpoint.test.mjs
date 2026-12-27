import { expect, jest, test } from "@jest/globals";
import notifyImageCheckpoint from "../../../src/conductor/notify/image-checkpoint.mjs";

test("sends a success notification for a published image checkpoint", async () => {
  const notifyConductor = jest.fn(async () => {});
  await notifyImageCheckpoint({
    lane: { id: "lane1", version: "11.2" },
    distribution: "debian",
    resultImage: { image: "repo:tag", digest: "sha256:1234567890123456789abc" },
    notifyConductor,
  });
  expect(notifyConductor).toHaveBeenCalledWith({
    title: "lane1 debian image checkpoint passed",
    description: "Image build, smoke test, provenance, and publication completed.",
    status: "success",
    fields: [
      { name: "Version", value: "11.2" },
      { name: "Image", value: "repo:tag" },
      { name: "Digest", value: "sha256:123456789012…" },
    ],
  });
});
