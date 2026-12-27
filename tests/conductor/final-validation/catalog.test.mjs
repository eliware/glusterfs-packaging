import { expect, jest, test } from "@jest/globals";
import validatePublicationCatalog from "../../../src/conductor/final-validation/catalog.mjs";

test("checks catalog consistency and records failed lanes", async () => {
  const catalog = { schema: 1, images: [] };
  const readMetadata = jest.fn(async () => catalog);
  const findReleaseConsistencyIssues = jest.fn(() => ["catalog mismatch"]);
  const result = await validatePublicationCatalog({
    results: [
      { status: "fulfilled", value: { package: { candidate_id: "p1" } } },
      { status: "rejected", reason: new Error("build failed") },
      { status: "rejected", reason: { code: "NO_MESSAGE" } },
    ],
    lanes: [{ id: "debian" }, { id: "rpm" }, { id: "ubuntu" }],
    publicationRoot: "/publication",
    readMetadata,
    findReleaseConsistencyIssues,
  });
  expect(result).toEqual({
    catalog,
    failures: ["catalog mismatch"],
    laneFailures: [
      "rpm: lane did not complete successfully: build failed",
      "ubuntu: lane did not complete successfully: [object Object]",
    ],
  });
  expect(findReleaseConsistencyIssues).toHaveBeenCalledWith({
    checkpoints: { debian: { package: { candidate_id: "p1" } } },
    catalog,
  });
});
