import { expect, test } from "@jest/globals";
import validateImages from "../../../src/conductor/final-validation/image.mjs";

test("reports missing image provenance and digest", async () => {
  const failures = [];
  await validateImages({
    lane: { id: "deb", format: "deb", distribution: "debian" },
    value: { images: {} },
    checkMetadataDocument: () => {
      throw new Error("invalid smoke");
    },
    catalog: { images: [] },
    failures,
  });
  expect(failures).toEqual([
    "deb/debian: missing image provenance",
    "deb/debian: missing image digest",
    "deb/debian: invalid smoke",
    "deb/debian: missing catalog image record",
  ]);
});
