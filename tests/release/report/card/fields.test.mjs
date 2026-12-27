import { expect, test } from "@jest/globals";
import buildReleaseCardFields from "../../../../src/release/report/card/fields.mjs";

test("assembles operating system, package, image, and validation fields", () => {
  const fields = buildReleaseCardFields({
    baseUrl: "https://example.test",
    data: {
      platforms: [
        {
          label: "Debian 12",
          failures: [],
          packages: [{ format: "DEB", channel: "stable", version: "15.2.0" }],
          images: [{ image: "ghcr.io/example/app" }],
        },
        { label: "Failed host", failures: ["failed"], packages: [], images: [] },
      ],
      validation: { passed: 3, total: 4 },
    },
  });
  expect(fields.map(({ name }) => name)).toEqual([
    "Operating systems",
    "Packages",
    "Images",
    "Validation",
  ]);
  expect(fields).toMatchObject([
    { value: "✓ Debian 12\n✕ Failed host" },
    { value: "Debian 12: DEB stable 15.2.0" },
    { value: "Debian 12: ghcr.io/example/app" },
    { value: "3/4 checks passed" },
  ]);
});

test("shows empty artifact labels and a zero validation total", () => {
  expect(
    buildReleaseCardFields({
      baseUrl: "https://example.test",
      data: { platforms: [], validation: { passed: 0 } },
    }),
  ).toMatchObject([
    { value: "No artifacts" },
    { value: "No artifacts" },
    { value: "No artifacts" },
    { value: "0/0 checks passed" },
  ]);
});
