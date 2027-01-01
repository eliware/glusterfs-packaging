import { expect, jest, test } from "@jest/globals";
import copyCandidateProvenance from "../../../../src/publish/candidate/filesystem/provenance.mjs";

test("copies provenance records and checksums without assets", async () => {
  const copyOptional = jest.fn(async () => {});
  await copyCandidateProvenance({
    provenanceRoot: "/provenance",
    target: "/target",
    copyOptional,
  });
  expect(copyOptional).toHaveBeenCalledTimes(3);
  expect(copyOptional).toHaveBeenCalledWith(
    "/provenance/provenance.json.asc",
    "/target/provenance.json.asc",
  );
  expect(copyOptional).not.toHaveBeenCalledWith("/provenance/assets", "/target/assets");
});

test("skips provenance when no source root exists", async () => {
  const copyOptional = jest.fn();
  await copyCandidateProvenance({ provenanceRoot: "", target: "/target", copyOptional });
  expect(copyOptional).not.toHaveBeenCalled();
});
