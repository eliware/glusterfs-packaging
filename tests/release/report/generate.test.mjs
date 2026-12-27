import { jest, test, expect } from "@jest/globals";
import createFsPromisesMock from "../../../test-fixtures/mocks/fs-promises.mjs";

const fs = createFsPromisesMock(jest);
const readFile = fs.api.readFile;
const logoFiles = [];
fs.api.readFile = jest.fn(async (file, encoding) => {
  if (file instanceof URL) {
    logoFiles.push(file);
    return Buffer.from("<svg />");
  }
  return readFile(file, encoding);
});
const page = {
  setContent: jest.fn(async () => {}),
  setViewport: jest.fn(async () => {}),
  screenshot: jest.fn(async ({ path }) => fs.api.writeFile(path, "png")),
};
const browser = { close: jest.fn(async () => {}), newPage: jest.fn(async () => page) };
const puppeteer = { launch: jest.fn(async () => browser) };
jest.unstable_mockModule("node:fs/promises", () => fs.api);
jest.unstable_mockModule("puppeteer", () => ({ default: puppeteer }));
const { default: generateReleaseReport } = await import("../../../src/release/report/generate.mjs");

test("release report writes the card and report for published lanes", async () => {
  const result = await generateReleaseReport({
    runId: "run-1",
    outputRoot: "/publish",
    baseUrl: "https://example.test",
    results: [{ id: "lane-1", status: "published", build: { package_format: "rpm" } }],
  });
  expect(result).toMatchObject({
    cardUrl: "https://example.test/metadata/runs/run-1/release-card.png",
    successful: 1,
    total: 1,
  });
  expect(browser.close).toHaveBeenCalledTimes(1);
  expect(fs.files.has("/publish/metadata/latest-release-card.png")).toBe(true);
  expect(logoFiles[0].pathname.replaceAll("\\", "/")).toMatch(/\/assets\/eliware-brand\.svg$/);
  const previousChrome = process.env.CHROME_BIN;
  process.env.CHROME_BIN = "/custom/chrome";
  await generateReleaseReport({ runId: "run-custom-chrome", outputRoot: "/publish", results: [] });
  expect(puppeteer.launch).toHaveBeenLastCalledWith(
    expect.objectContaining({ executablePath: "/custom/chrome" }),
  );
  delete process.env.CHROME_BIN;
  await generateReleaseReport({ runId: "run-default-chrome", outputRoot: "/publish", results: [] });
  expect(puppeteer.launch).toHaveBeenLastCalledWith(
    expect.objectContaining({ executablePath: "/usr/bin/google-chrome" }),
  );
  if (previousChrome !== undefined) process.env.CHROME_BIN = previousChrome;
});

test("renders partial and failed reports with default paths and closes on render errors", async () => {
  const results = [
    {
      status: "fulfilled",
      id: "debian-stable",
      build: { package_format: "deb", distribution: "debian", version: "15.2.0" },
    },
    {
      status: "partial",
      id: "ubuntu-stable",
      build: { package_format: "deb", distribution: "ubuntu" },
    },
    { status: "failed", id: "epel10-stable", error: "build failed" },
    { status: "published", id: "published-without-package-details" },
  ];
  const failed = await generateReleaseReport({ runId: "run-failed", results });
  expect(failed).toMatchObject({ successful: 2, partial: 1, total: 4, packageCount: 1 });
  await generateReleaseReport({ runId: "run-partial", results: results.slice(0, 2) });
  page.screenshot.mockRejectedValueOnce(new Error("render failed"));
  await expect(generateReleaseReport({ runId: "run-error", results: [] })).rejects.toThrow(
    "render failed",
  );
  expect(browser.close).toHaveBeenCalledTimes(6);
});

test("writes a failed publication report without replacing latest artifacts", async () => {
  await generateReleaseReport({
    runId: "run-publication-failed",
    outputRoot: "/publish-failed",
    results: [{ status: "fulfilled" }],
    publicationValidationFailed: true,
    updateLatest: false,
  });
  const report = JSON.parse(
    await fs.api.readFile(
      "/publish-failed/metadata/runs/run-publication-failed/release-report.json",
      "utf8",
    ),
  );
  expect(report.status).toBe("attention");
  expect(fs.files.has("/publish-failed/metadata/latest-release-card.png")).toBe(false);
});
