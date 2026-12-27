import { expect, jest, test } from "@jest/globals";
import validateImageProvenance from "../../../../src/conductor/final-validation/image/provenance.mjs";

const setup = () => ({
  lane: { id: "deb" },
  distribution: "debian",
  publicationRoot: "/publication",
  resolvePublicationFile: jest.fn((root, file) => `${root}/${file}`),
  checkMetadata: jest.fn(),
  failures: [],
});

test("checks image provenance metadata", async () => {
  const input = setup();
  await validateImageProvenance({ ...input, provenance: "image.json" });
  expect(input.checkMetadata).toHaveBeenCalledWith(
    "/publication/image.json",
    "deb/debian image provenance",
    ["schema", "record", "files", "checksums_sha256"],
  );
  expect(input.failures).toEqual([]);
});

test("reports missing image provenance", async () => {
  const input = setup();
  await validateImageProvenance({ ...input });
  expect(input.failures).toEqual(["deb/debian: missing image provenance"]);
});

test("checks image failure provenance", async () => {
  const input = setup();
  await validateImageProvenance({ ...input, provenance: "failure.json", failure: true });
  expect(input.checkMetadata).toHaveBeenCalledWith(
    "/publication/failure.json",
    "deb/debian image failure provenance",
    ["schema", "record", "files", "checksums_sha256"],
  );
});
