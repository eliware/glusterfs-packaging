import { test, expect, jest } from "@jest/globals";
import finishLaneResult from "../../src/conductor/finish-lane-result.mjs";

const input = (overrides = {}) => ({
  lane: { id: "lane1", sourceCommit: "abc" },
  dryRun: false,
  skipPublication: false,
  candidate: "/candidate",
  result: { build_log: "/build.log" },
  validationTemp: "/tmp/validation",
  rm: jest.fn(async () => {}),
  log: jest.fn(),
  imageFailures: [],
  checkpoint: { images: {}, package: {} },
  images: [],
  imagesChanged: true,
  smoke: { status: "passed" },
  baseImageReference: () => "base",
  baseDigest: () => "sha256:base",
  ...overrides,
});

test("cleans published package files and returns a completed lane", async () => {
  const data = input();
  const result = await finishLaneResult(data);
  expect(data.rm).toHaveBeenCalledTimes(3);
  expect(result).toMatchObject({
    id: "lane1",
    status: "published",
    changed: true,
    base_image: "base",
  });
});

test("returns partial status and skips candidate cleanup when publication is disabled", async () => {
  const data = input({
    dryRun: true,
    imageFailures: [{ distribution: "oracle" }],
    candidate: undefined,
    result: {},
  });
  const result = await finishLaneResult(data);
  expect(result.status).toBe("partial");
  expect(data.rm).toHaveBeenCalledTimes(1);
});

test("returns published status when image work changed without a candidate", async () => {
  const result = await finishLaneResult(
    input({
      skipPublication: true,
      candidate: undefined,
      result: {},
      validationTemp: null,
      imagesChanged: true,
      checkpoint: {},
    }),
  );
  expect(result).toMatchObject({ status: "not-published", changed: true, images: {} });
});

test("reports dry runs without claiming publication", async () => {
  const result = await finishLaneResult(input({ dryRun: true, candidate: undefined, result: {} }));
  expect(result.status).toBe("dry-run");
});

test("removes the candidate when no build log exists", async () => {
  const data = input({ result: {}, validationTemp: null });
  await finishLaneResult(data);
  expect(data.rm).toHaveBeenCalledTimes(1);
});

test("removes validation data when candidate cleanup fails", async () => {
  const data = input({ rm: jest.fn().mockRejectedValueOnce(new Error("cleanup failed")) });
  await expect(finishLaneResult(data)).rejects.toThrow("cleanup failed");
  expect(data.rm).toHaveBeenCalledWith("/tmp/validation", { recursive: true, force: true });
});
