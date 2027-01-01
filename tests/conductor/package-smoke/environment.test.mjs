import { expect, test } from "@jest/globals";
import smokeEnvironment from "../../../src/conductor/package-smoke/environment.mjs";

test("passes only the tool path and candidate identity to smoke-test", () => {
  const input = {
    lane: {
      format: "rpm",
      id: "epel10-stable",
      distribution: "epel10",
      sourceCommit: "a".repeat(40),
    },
    runId: "42",
    requestId: "123",
    attempt: 2,
    candidateDigest: "sha256:" + "b".repeat(64),
    candidateDir: "/candidate",
  };
  const result = "/candidate/validation.json";
  expect(
    smokeEnvironment(input, result, { PATH: "/bin", GNUPGHOME: "private", GH_TOKEN: "private" }),
  ).toEqual({
    PATH: "/bin",
    PACKAGE_FORMAT: "rpm",
    PACKAGE_DIR: "/candidate",
    SMOKE_RESULT: result,
    CONDUCTOR_RUN_ID: "42",
    CONDUCTOR_SMOKE_LANE: "epel10-stable",
    CONDUCTOR_SMOKE_REQUEST_ID: "123",
    CONDUCTOR_SMOKE_ATTEMPT: "2",
    CONDUCTOR_SMOKE_STAGE: "smoke-test",
    CONDUCTOR_SMOKE_DISTRIBUTION: "epel10",
    CONDUCTOR_SOURCE_REVISION: input.lane.sourceCommit,
    CONDUCTOR_SMOKE_CANDIDATE_DIGEST: input.candidateDigest,
  });
  expect(smokeEnvironment(input, result).PATH).toBe(process.env.PATH);
});
