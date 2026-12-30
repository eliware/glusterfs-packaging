import { expect, test } from "@jest/globals";
import recordImageLabelProof from "../../../../src/conductor/kubernetes/lifecycle/label-proof.mjs";

test("records verified image labels for the staged digest", () => {
  const smokeValidation = { checks: {}, smoke_job_result: { checks: {} } };
  expect(
    recordImageLabelProof({
      smokeValidation,
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: { revision: "a" },
      actualLabels: { revision: "a" },
    }),
  ).toEqual({
    checks: {
      image_labels: {
        status: "passed",
        digest: `sha256:${"b".repeat(64)}`,
        fields: ["revision"],
        values: { revision: "a" },
      },
    },
    smoke_job_result: {
      checks: {
        image_labels: {
          status: "passed",
          digest: `sha256:${"b".repeat(64)}`,
          fields: ["revision"],
          values: { revision: "a" },
        },
      },
    },
  });
});

test("creates observed identity checks when absent", () => {
  const smokeValidation = { checks: {}, run_id: "run-1", candidate_digest: "sha256:proof" };
  recordImageLabelProof({
    smokeValidation,
    pinned: `registry/image@sha256:${"b".repeat(64)}`,
    expectedLabels: { revision: "a" },
    actualLabels: { revision: "a" },
  });
  expect(smokeValidation.smoke_job_result).toMatchObject({
    run_id: "run-1",
    candidate_digest: "sha256:proof",
    checks: { image_labels: { status: "passed" } },
  });
});

test("rejects label values that differ from the inspected image", () => {
  expect(() =>
    recordImageLabelProof({
      smokeValidation: { checks: {}, smoke_job_result: { checks: {} } },
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: { revision: "a" },
      actualLabels: { revision: "other" },
    }),
  ).toThrow("image labels failed validation");
});

test.each(["registry/image@sha256:bad", "registry/image"])(
  "rejects a staged image without an exact digest: %s",
  (pinned) => {
    expect(() =>
      recordImageLabelProof({ smokeValidation: {}, pinned, expectedLabels: {} }),
    ).toThrow("no verified digest");
  },
);

test("rejects invalid result checks before recording image labels", () => {
  expect(() =>
    recordImageLabelProof({
      smokeValidation: { checks: [] },
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: {},
    }),
  ).toThrow("checks must be an object");
});

test("rejects invalid observed checks before recording image labels", () => {
  expect(() =>
    recordImageLabelProof({
      smokeValidation: { checks: {}, smoke_job_result: { checks: [] } },
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: { revision: "a" },
      actualLabels: { revision: "a" },
    }),
  ).toThrow("observed checks must be an object");
});
