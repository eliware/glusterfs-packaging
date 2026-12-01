import { expect, jest, test } from "@jest/globals";
import renderReleaseCard from "../../../src/release/report/render-card.mjs";

const setup = () => {
  const page = {
    setViewport: jest.fn(async () => {}),
    setContent: jest.fn(async () => {}),
    screenshot: jest.fn(async () => {}),
  };
  const browser = { newPage: jest.fn(async () => page), close: jest.fn(async () => {}) };
  const launchBrowser = jest.fn(async () => browser);
  return { page, browser, launchBrowser };
};

test("renders the release card and closes the browser", async () => {
  const input = setup();
  await renderReleaseCard({
    html: "<html />",
    pngPath: "/card.png",
    launchBrowser: input.launchBrowser,
  });
  expect(input.launchBrowser).toHaveBeenCalledWith({
    headless: true,
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });
  expect(input.page.screenshot).toHaveBeenCalledWith({ path: "/card.png", type: "png" });
  expect(input.browser.close).toHaveBeenCalled();
});

test("closes the browser when rendering fails", async () => {
  const input = setup();
  input.page.screenshot.mockRejectedValueOnce(new Error("render failed"));
  await expect(
    renderReleaseCard({
      html: "<html />",
      pngPath: "/card.png",
      launchBrowser: input.launchBrowser,
    }),
  ).rejects.toThrow("render failed");
  expect(input.browser.close).toHaveBeenCalled();
});
