import { expect, test } from "@jest/globals";
import getImageRecoveryIdentity from "../../../src/conductor/select-lane-image-jobs/recovery-identity.mjs";

const result = () => ({
  request_id: "1234567890124",
  attempt: 2,
  build: {
    provider: "buildkit",
    request_id: "1234567890124",
    attempt: 2,
  },
});

test("returns matching durable request and build identities", () => {
  expect(getImageRecoveryIdentity(result())).toEqual({
    request_id: "1234567890124",
    attempt: 2,
    build_request_id: "1234567890124",
    build_attempt: 2,
  });
});

test.each(["request_id", "attempt", "build.request_id", "build.attempt"])(
  "rejects a mismatched durable %s",
  (field) => {
    const pending = result();
    if (field === "request_id") pending.request_id = "1234567890125";
    if (field === "attempt") pending.attempt = 1;
    if (field === "build.request_id") pending.build.request_id = "1234567890125";
    if (field === "build.attempt") pending.build.attempt = 1;
    expect(() => getImageRecoveryIdentity(pending)).toThrow("does not match its checkpoint");
  },
);

test("keeps historical recovery without a BuildKit proof", () => {
  expect(getImageRecoveryIdentity({ request_id: "legacy", build: { provider: "actions" } })).toBe(
    undefined,
  );
});
