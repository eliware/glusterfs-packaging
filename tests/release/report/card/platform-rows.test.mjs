import { expect, test } from "@jest/globals";
import renderReleaseCardPlatformRows from "../../../../src/release/report/card/platform-rows.mjs";

test("renders escaped platform labels and package and image summaries", () => {
  expect(
    renderReleaseCardPlatformRows([
      {
        label: "Debian <12>",
        failures: [],
        packages: [{ format: "DEB", channel: "stable", version: "12.0" }],
        images: [{ image: "ghcr.io/example/app" }],
      },
    ]),
  ).toContain("✓ Debian &lt;12&gt;</div><div>DEB stable 12.0</div><div>1 passed");
});

test("renders empty package and image summaries for failed platforms", () => {
  expect(
    renderReleaseCardPlatformRows([
      { label: "Failed host", failures: ["failed"], packages: [], images: [] },
    ]),
  ).toContain("✕ Failed host</div><div>—</div><div>—");
});

test("returns no rows when no platforms exist", () => {
  expect(renderReleaseCardPlatformRows([])).toBe("");
});
