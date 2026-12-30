import history from "../../../test-fixtures/image-history.mjs";
import { test, expect, jest } from "@jest/globals";
import validateImages from "../../../src/conductor/final-validation/image.mjs";

const setup = () => {
  const failures = [];
  const checkMetadata = jest.fn();
  const checkMetadataDocument = jest.fn();
  const checkValidationRecord = jest.fn();
  const resolvePublicationFile = jest.fn((root, file) => `${root}/${file}`);
  return {
    failures,
    checkMetadata,
    checkMetadataDocument,
    checkValidationRecord,
    resolvePublicationFile,
  };
};

test("checks RPM image targets and skips failed image result checks", async () => {
  const input = setup();
  const distributions = ["centos-stream", "rocky", "alma", "oracle"];
  const cases = distributions.map((name) => history(name, "rpm"));
  input.checkMetadata.mockImplementation(async (file) => ({
    record: cases.find((item) => file.includes("/" + item.distribution + "/"))?.proof,
  }));
  await validateImages({
    lane: { ...cases[0].lane, format: "rpm" },
    value: {
      images: Object.fromEntries(cases.map((item) => [item.distribution, item.checkpoint])),
      image_failures: [{ distribution: "rocky", provenance: "rocky-failure.json" }],
      image_results: [cases[0].imageResult],
    },
    publicationRoot: "/publication",
    ...input,
    catalog: { images: cases.map((item) => item.catalog.images[0]) },
  });
  expect(input.failures).toEqual([]);
  expect(input.checkMetadata).toHaveBeenCalledTimes(4);
  expect(input.checkMetadataDocument).toHaveBeenCalledTimes(3);
  expect(input.checkValidationRecord).toHaveBeenCalledTimes(3);
});

test("checks the selected DEB target and reports its failures", async () => {
  const input = setup();
  await validateImages({
    lane: {
      id: "deb",
      version: "11.2",
      sourceCommit: "source-sha",
      format: "deb",
      distribution: "ubuntu",
    },
    value: { images: {} },
    publicationRoot: "/publication",
    resolvePublicationFile: input.resolvePublicationFile,
    checkMetadata: input.checkMetadata,
    checkMetadataDocument: () => {
      throw new Error("invalid smoke");
    },
    checkValidationRecord: input.checkValidationRecord,
    catalog: { images: [] },
    failures: input.failures,
  });
  expect(input.failures).toEqual([
    "deb/ubuntu: missing image provenance",
    "deb/ubuntu: missing image digest",
    "deb/ubuntu: invalid smoke",
    "deb/ubuntu: missing catalog image record",
  ]);
});
