import { expect, test } from "@jest/globals";
import packageRow from "../../../../src/release/report/platform/package.mjs";

test("formats package fields and truncates the source commit", () => {
  expect(
    packageRow({
      build: {
        package_format: "deb",
        channel: "stable",
        version: "19.0.0",
        source_commit: "1234567890123456",
      },
      package: { provenance: "/package" },
    }),
  ).toEqual({
    format: "DEB",
    channel: "stable",
    version: "19.0.0",
    commit: "123456789012",
    provenance: "/package",
  });
});

test("uses defaults for missing package fields", () => {
  expect(packageRow({})).toEqual({
    format: "PACKAGE",
    channel: "unknown",
    version: "unknown",
    commit: "",
    provenance: "",
  });
});
