import { expect, jest, test } from "@jest/globals";
import createFsPromisesMock from "../../../test-fixtures/mocks/fs-promises.mjs";

const fs = createFsPromisesMock(jest);
const render = jest.fn(async ({ pngPath }) => fs.api.writeFile(pngPath, "png"));
jest.unstable_mockModule("node:fs/promises", () => fs.api);
jest.unstable_mockModule("../../../src/release/report/render-card.mjs", () => ({
  default: render,
}));
const { default: writeReleaseReportFiles } = await import("../../../src/release/report/files.mjs");

test("writes report files and updates latest artifacts", async () => {
  await fs.api.mkdir("/publish/metadata/runs/run", { recursive: true });
  await writeReleaseReportFiles({
    directory: "/publish/metadata/runs/run",
    html: "card",
    createReport: () => ({ status: "ok" }),
    outputRoot: "/publish",
    runId: "run",
    reportUrl: "/report",
    latestCardUrl: "/card",
  });
  expect(fs.files.has("/publish/metadata/runs/run/release-report.json")).toBe(true);
  expect(fs.files.has("/publish/metadata/latest-release-card.png")).toBe(true);
});
