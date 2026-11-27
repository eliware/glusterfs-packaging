import { afterEach, test, expect, jest } from "@jest/globals";
import logPlannedImages from "../../../src/conductor/image/plan.mjs";

afterEach(() => {
  delete process.env.PUBLISH_ROOT;
});

test("logs planned and skipped image targets", async () => {
  process.env.PUBLISH_ROOT = "/publication";
  const log = jest.fn();
  const imageInputsMatch = jest.fn(({ distribution }) => distribution === "debian");

  await logPlannedImages({
    checkpoint: {
      package: { candidate_id: "candidate-1" },
      images: { debian: { provenance: "debian/provenance.json" } },
    },
    imageInputsMatch,
    lane: { id: "debian-stable", format: "deb", distribution: "debian", version: "12.3" },
    log,
  });

  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({
      distribution: "debian",
      packageCandidate: "candidate-1",
      provenanceExists: false,
    }),
  );
  expect(log).toHaveBeenCalledWith(
    "debian-stable: image skipped",
    "debian ghcr.io/eliware/debian12-gluster:12.3",
  );
});

test("uses image result provenance and plans when inputs differ", async () => {
  process.env.PUBLISH_ROOT = "/publication";
  const log = jest.fn();
  await logPlannedImages({
    checkpoint: {
      package_candidate: "candidate-2",
      images: { ubuntu: { result: { provenance: "ubuntu/provenance.json" } } },
    },
    imageInputsMatch: () => false,
    lane: { id: "ubuntu-stable", format: "deb", distribution: "ubuntu", version: "24.1" },
    log,
  });

  expect(log).toHaveBeenCalledWith(
    "ubuntu-stable: image planned",
    "ubuntu ghcr.io/eliware/ubuntu24-gluster:24.1",
  );
});

test("uses the default candidate when no provenance or package candidate exists", async () => {
  const imageInputsMatch = jest.fn(() => true);
  await logPlannedImages({
    checkpoint: { images: {} },
    imageInputsMatch,
    lane: { id: "debian-stable", format: "deb", distribution: "debian", version: "12.3" },
    log: jest.fn(),
  });

  expect(imageInputsMatch).toHaveBeenCalledWith(
    expect.objectContaining({
      packageCandidate: "debian-stable-12.3",
      provenanceExists: false,
    }),
  );
});
