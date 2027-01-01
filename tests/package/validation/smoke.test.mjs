import { test, expect } from "@jest/globals";
import verify from "../../../src/package/validation/smoke.mjs";
import fixture from "../../../test-fixtures/publication.mjs";
test.each(["stable", "preview"])("binds %s smoke-test to the original job and outputs", (mode) => {
  const { lane, pending } = fixture("epel10", mode);
  const result = pending.build;
  expect(() => verify(lane, result, pending.validation)).not.toThrow();
  for (const change of [
    { request_id: "99" },
    { lane: "other" },
    { attempt: 42 },
    { candidate_digest: "sha256:" + "0".repeat(64) },
    { run_id: "99" },
    { distribution: "other" },
    { source_commit: "b".repeat(40) },
  ]) {
    const validation = { ...pending.validation, ...change };
    expect(() => verify(lane, { ...result, validation }, validation)).toThrow();
  }
});
