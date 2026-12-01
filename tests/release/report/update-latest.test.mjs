import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import updateLatestReleaseArtifacts from "../../../src/release/report/update-latest.mjs";

test("copies the latest card and writes its report pointer", async () => {
  const copyFile = jest.fn(async () => {});
  const writeFile = jest.fn(async () => {});
  await updateLatestReleaseArtifacts({
    outputRoot: "/publish",
    pngPath: "/publish/metadata/runs/run-1/release-card.png",
    runId: "run-1",
    reportUrl: "https://example.test/report.json",
    latestCardUrl: "https://example.test/latest.png",
    copyFile,
    writeFile,
  });
  expect(copyFile).toHaveBeenCalledWith(
    "/publish/metadata/runs/run-1/release-card.png",
    path.join("/publish", "metadata", "latest-release-card.png"),
  );
  expect(writeFile).toHaveBeenCalledWith(
    path.join("/publish", "metadata", "latest-release-report.json"),
    expect.stringContaining('"run_id": "run-1"'),
  );
});
