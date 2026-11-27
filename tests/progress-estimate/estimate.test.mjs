import { test, expect, jest } from "@jest/globals";
import estimateBuildProgress from "../../src/progress-estimate/estimate.mjs";
import checkpoints from "../../src/progress-estimate/checkpoints.mjs";
test("estimates progress from non-linear build checkpoints", () => {
  const result = estimateBuildProgress(1960, 1_000, 35_000);
  expect(result.percent).toBe(8);
  expect(result.etaSeconds).toBe(353);
  expect(result.target).toBe(checkpoints.at(-1)[0]);
});

test("returns zero progress when the start time or line count is missing", () => {
  expect(estimateBuildProgress(4, 0, 50)).toMatchObject({
    percent: 0,
    etaSeconds: null,
    lines: 4,
  });
  expect(estimateBuildProgress(0, 1_000, 50)).toMatchObject({
    percent: 0,
    etaSeconds: null,
    lines: 0,
  });
  expect(estimateBuildProgress("invalid", 1_000, 50).lines).toBe(0);
  jest.useFakeTimers({ now: 1_000 });
  expect(estimateBuildProgress(1, 1_000).lines).toBe(1);
  jest.useRealTimers();
});

test("interpolates between checkpoints and clamps completed progress", () => {
  const points = [
    [0, 0],
    [10, 10],
    [10, 20],
    [30, 40],
  ];
  expect(estimateBuildProgress(5, 1_000, 6_000, points)).toMatchObject({
    percent: 12,
    etaSeconds: 35,
    lines: 5,
    target: 30,
  });
  expect(estimateBuildProgress(15, 1_000, 6_000, points).percent).toBe(62);
  expect(estimateBuildProgress(50, 1_000, 6_000, points).percent).toBe(99);
});

test("uses a minimum speed factor when an early checkpoint has no elapsed time", () => {
  const points = [
    [100, 0],
    [200, 100],
  ];
  expect(estimateBuildProgress(50, 1_000, 6_000, points)).toMatchObject({
    percent: 0,
    etaSeconds: 100,
    lines: 50,
    target: 200,
  });
});
