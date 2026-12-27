import { createHash } from "node:crypto";
import { expect, test } from "@jest/globals";
import readCandidateArchive from "../../src/conductor/read-candidate-archive.mjs";
import packageWorkflowArchive from "../../test-fixtures/package-workflow-archive.mjs";

test("verifies bundle metadata after reading the ZIP archive", () => {
  const packageData = Buffer.from("rpm-content");
  const manifest = Buffer.from(
    JSON.stringify({
      request_id: "request-1",
      files: [
        {
          name: "candidate/package.rpm",
          sha256: createHash("sha256").update(packageData).digest("hex"),
        },
      ],
    }),
  );
  const result = readCandidateArchive({
    bytes: packageWorkflowArchive([
      ["bundle.json", manifest],
      ["candidate/package.rpm", packageData],
    ]),
    expected: { request_id: "request-1" },
  });
  expect(result.manifest.request_id).toBe("request-1");
  expect(result.entries.map(({ name }) => name)).toEqual(["bundle.json", "candidate/package.rpm"]);
});
