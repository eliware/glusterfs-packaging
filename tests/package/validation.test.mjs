import { test, expect } from "@jest/globals";
import { PACKAGE_CHECKS } from "../../src/validation-schema.mjs";
import {
  attachPublishedPackageCheckpoint,
  mergePackageValidation,
  mergePackageSmoke2Records,
  packageSmoke2Passed,
  packageSmoke2Complete,
  packageSmoke2Targets,
  packageCheckpointInputsMatch,
  packageCandidateForPublication,
} from "../../src/package/validation.mjs";

test("attaches a reused published package record to the active checkpoint", () => {
  const checkpoint = {
    status: "published",
    package_candidate: { status: "smoke2-passed" },
  };
  const packageRecord = {
    status: "published",
    candidate_id: "ubuntu-rolling-2026.08.19-commit",
    published_root: "/repository/ubuntu/noble/amd64/previews/ubuntu-rolling-2026.08.19-commit",
    provenance: "/metadata/runs/old/package/provenance.json",
  };
  expect(attachPublishedPackageCheckpoint(checkpoint, packageRecord)).toEqual({
    status: "published",
    package_candidate: { status: "smoke2-passed" },
    package: packageRecord,
  });
});

const passed = (id) => ({
  target_os: id,
  validation: {
    checks: Object.fromEntries(PACKAGE_CHECKS.map((check) => [check, { status: "passed" }])),
    distributions: [{ id, package_core: { status: "passed" } }],
  },
});

test("RPM smoke-2 requires all four EL10 targets", () => {
  const lane = { format: "rpm" };
  expect(packageSmoke2Targets(lane)).toHaveLength(4);
  expect(packageSmoke2Complete({ smoke2: [passed("centos-stream-10")] }, lane)).toBe(false);
  expect(
    packageSmoke2Complete(
      {
        smoke2: packageSmoke2Targets(lane).map(passed),
      },
      lane,
    ),
  ).toBe(true);
});

test("DEB smoke-2 is independent per target OS", () => {
  const lane = { format: "deb", distribution: "ubuntu" };
  expect(packageSmoke2Targets(lane)).toEqual(["ubuntu-noble"]);
  expect(packageSmoke2Complete({ smoke2: [passed("ubuntu-noble")] }, lane)).toBe(true);
  expect(packageSmoke2Complete({ smoke2: [passed("debian-bookworm")] }, lane)).toBe(false);
  expect(packageSmoke2Targets({ format: "deb", distribution: "debian" })).toEqual([
    "debian-bookworm",
  ]);
  expect(packageSmoke2Complete({}, lane)).toBe(false);
});

test("package checkpoint reuse requires an identified, provenance-linked candidate", () => {
  const lane = {
    format: "deb",
    distribution: "debian",
    sourceCommit: "abc123",
  };
  const checkpoint = {
    status: "published",
    source_commit: "abc123",
    candidate_id: "debian-stable-11.2",
    provenance: "/debian/bookworm/stable/provenance.json",
    smoke1: {
      checks: Object.fromEntries(PACKAGE_CHECKS.map((check) => [check, { status: "passed" }])),
      distributions: [{ id: "debian-bookworm", package_core: { status: "passed" } }],
    },
    smoke2: [passed("debian-bookworm")],
  };
  expect(packageCheckpointInputsMatch(checkpoint, lane)).toBe(true);
  expect(packageCheckpointInputsMatch({ ...checkpoint, smoke1: undefined }, lane)).toBe(false);
  expect(packageCheckpointInputsMatch({ ...checkpoint, candidate_id: undefined }, lane)).toBe(
    false,
  );
  expect(packageCheckpointInputsMatch({ ...checkpoint, provenance: undefined }, lane)).toBe(false);
});

test("publication keeps the reused Debian or Ubuntu candidate path", () => {
  const lane = { id: "ubuntu-rolling", version: "2026.08.19-abc123" };
  expect(
    packageCandidateForPublication(lane, {
      candidate_id: "ubuntu-rolling-2026.08.18-def456",
    }),
  ).toBe("ubuntu-rolling-2026.08.18-def456");
  expect(
    packageCandidateForPublication(lane, null, {
      candidate_id: "ubuntu-rolling-2026.08.19-abc123",
    }),
  ).toBe("ubuntu-rolling-2026.08.19-abc123");
  expect(packageCandidateForPublication(lane, null, null)).toBe("ubuntu-rolling-2026.08.19-abc123");
});

test("merged validation records smoke stages and target results", () => {
  const merged = mergePackageValidation(
    {
      distributions: [{ id: "centos-stream-10", package_core: { status: "passed" } }],
    },
    [passed("rocky-10"), passed("almalinux-10")],
  );
  expect(merged.smoke_stages.smoke1.status).toBe("passed");
  expect(merged.smoke_stages.smoke2.targets).toEqual(["rocky-10", "almalinux-10"]);
  expect(merged.distributions.map(({ id }) => id)).toEqual([
    "centos-stream-10",
    "rocky-10",
    "almalinux-10",
  ]);
  expect(mergePackageValidation({}, [{ validation: {} }]).distributions).toEqual([]);
});

test("smoke-2 records can resume with only incomplete targets", () => {
  const lane = { format: "rpm" };
  const first = passed("centos-stream-10");
  const merged = mergePackageSmoke2Records(lane, [first]);
  expect(packageSmoke2Passed(first, "centos-stream-10")).toBe(true);
  expect(
    packageSmoke2Passed(
      { ...first, validation: { ...first.validation, checks: {} } },
      "centos-stream-10",
    ),
  ).toBe(false);
  expect(
    packageSmoke2Passed(
      {
        ...first,
        validation: {
          ...first.validation,
          checks: { ...first.validation.checks, install: { status: "failed" } },
        },
      },
      "centos-stream-10",
    ),
  ).toBe(false);
  expect(packageSmoke2Passed(first, "rocky-10")).toBe(false);
  expect(merged.map(({ target_os }) => target_os)).toEqual(["centos-stream-10"]);
  expect(
    mergePackageSmoke2Records(lane, [first], [passed("rocky-10")]).map(
      ({ target_os }) => target_os,
    ),
  ).toEqual(["centos-stream-10", "rocky-10"]);
  expect(packageSmoke2Passed(null, "centos-stream-10")).toBe(false);
  expect(mergePackageSmoke2Records(lane, [{ validation: {} }])).toEqual([]);
  expect(
    packageSmoke2Complete({ smoke2: [{ target_os: "centos-stream-10", validation: {} }] }, lane),
  ).toBe(false);
});
