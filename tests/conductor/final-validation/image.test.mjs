import { test, expect, jest } from "@jest/globals";
import validateImages from "../../../src/conductor/final-validation/image.mjs";

const validResult = (_distribution) => ({
  distribution: _distribution,
  digest: `sha256:${"a".repeat(64)}`,
  container_validation: { run_id: "run-1", checks: {}, distributions: [] },
});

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
  await validateImages({
    lane: { id: "rpm", format: "rpm", distribution: "centos-stream" },
    value: {
      images: Object.fromEntries(
        distributions.map((distribution) => [
          distribution,
          { provenance: `${distribution}.json`, result: validResult(distribution) },
        ]),
      ),
      image_failures: [{ distribution: "rocky", provenance: "rocky-failure.json" }],
      image_results: [validResult("centos-stream")],
    },
    publicationRoot: "/publication",
    resolvePublicationFile: input.resolvePublicationFile,
    checkMetadata: input.checkMetadata,
    checkMetadataDocument: input.checkMetadataDocument,
    checkValidationRecord: input.checkValidationRecord,
    catalog: {
      images: distributions.map(() => ({
        image: { digest: `sha256:${"a".repeat(64)}` },
      })),
    },
    failures: input.failures,
  });
  expect(input.failures).toEqual([]);
  expect(input.checkMetadata).toHaveBeenCalledTimes(4);
  expect(input.checkMetadataDocument).toHaveBeenCalledTimes(3);
  expect(input.checkValidationRecord).toHaveBeenCalledTimes(3);
});

test("checks the selected DEB target and reports its failures", async () => {
  const input = setup();
  await validateImages({
    lane: { id: "deb", format: "deb", distribution: "ubuntu" },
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
