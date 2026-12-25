import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/targets.mjs";

test("selects all supported RPM smoke targets", () =>
  expect(method({ format: "rpm" })).toEqual([
    "centos-stream-10",
    "rocky-10",
    "almalinux-10",
    "oracle-linux-10",
  ]));

test("selects Debian and Ubuntu targets from the distribution", () => {
  expect(method({ format: "deb", distribution: "debian" })).toEqual(["debian-bookworm"]);
  expect(method({ format: "deb", distribution: "ubuntu" })).toEqual(["ubuntu-noble"]);
});

import {
  test as m_src_package_validation_mjs_test,
  expect as m_src_package_validation_mjs_expect,
} from "@jest/globals";
import { PACKAGE_CHECKS as m_src_package_validation_mjs_PACKAGE_CHECKS } from "../../../src/validation-schema/checks.mjs";
import { default as m_src_package_validation_mjs_mergePackageValidation } from "../../../src/package/validation/merge/validation.mjs";
import { default as m_src_package_validation_mjs_mergePackageSmoke2Records } from "../../../src/package/validation/merge/smoke2-records.mjs";
import { default as m_src_package_validation_mjs_packageSmoke2Passed } from "../../../src/package/validation/passed.mjs";
import { default as m_src_package_validation_mjs_packageSmoke2Complete } from "../../../src/package/validation/complete.mjs";
import { default as m_src_package_validation_mjs_packageSmoke2Targets } from "../../../src/package/validation/targets.mjs";
import { default as m_src_package_validation_mjs_packageCheckpointInputsMatch } from "../../../src/package/validation/checkpoint-inputs-match.mjs";
import { default as m_src_package_validation_mjs_packageCandidateForPublication } from "../../../src/package/validation/candidate-for-publication.mjs";

const m_src_package_validation_mjs_passed = (id) => ({
  target_os: id,
  validation: {
    checks: Object.fromEntries(
      m_src_package_validation_mjs_PACKAGE_CHECKS.map((check) => [
        check,
        {
          status: "passed",
        },
      ]),
    ),
    distributions: [
      {
        id,
        package_core: {
          status: "passed",
        },
      },
    ],
  },
});

m_src_package_validation_mjs_test("DEB smoke-2 is independent per target OS", () => {
  const lane = {
    format: "deb",
    distribution: "ubuntu",
  };
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Targets(lane),
  ).toEqual(["ubuntu-noble"]);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Complete(
      {
        smoke2: [m_src_package_validation_mjs_passed("ubuntu-noble")],
      },
      lane,
    ),
  ).toBe(true);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Complete(
      {
        smoke2: [m_src_package_validation_mjs_passed("debian-bookworm")],
      },
      lane,
    ),
  ).toBe(false);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Targets({
      format: "deb",
      distribution: "debian",
    }),
  ).toEqual(["debian-bookworm"]);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Complete({}, lane),
  ).toBe(false);
});
m_src_package_validation_mjs_test(
  "package checkpoint reuse requires an identified, provenance-linked candidate",
  () => {
    const lane = {
      format: "deb",
      distribution: "debian",
      sourceCommit: "abc123",
      builderImage: "builder@sha256:abc",
    };
    const checkpoint = {
      status: "published",
      source_commit: "abc123",
      builder_image: "builder@sha256:abc",
      candidate_id: "debian-stable-11.2",
      provenance: "/debian/bookworm/stable/provenance.json",
      smoke1: {
        checks: Object.fromEntries(
          m_src_package_validation_mjs_PACKAGE_CHECKS.map((check) => [
            check,
            {
              status: "passed",
            },
          ]),
        ),
        distributions: [
          {
            id: "debian-bookworm",
            package_core: {
              status: "passed",
            },
          },
        ],
      },
      smoke2: [m_src_package_validation_mjs_passed("debian-bookworm")],
    };
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCheckpointInputsMatch(checkpoint, lane),
    ).toBe(true);
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCheckpointInputsMatch(
        {
          ...checkpoint,
          smoke1: undefined,
        },
        lane,
      ),
    ).toBe(false);
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCheckpointInputsMatch(
        {
          ...checkpoint,
          candidate_id: undefined,
        },
        lane,
      ),
    ).toBe(false);
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCheckpointInputsMatch(
        {
          ...checkpoint,
          provenance: undefined,
        },
        lane,
      ),
    ).toBe(false);
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCheckpointInputsMatch(
        { ...checkpoint, builder_image: "builder@sha256:different" },
        lane,
      ),
    ).toBe(false);
  },
);
m_src_package_validation_mjs_test(
  "publication keeps the reused Debian or Ubuntu candidate path",
  () => {
    const lane = {
      id: "ubuntu-rolling",
      version: "2026.08.19-abc123",
    };
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCandidateForPublication(lane, {
        candidate_id: "ubuntu-rolling-2026.08.18-def456",
      }),
    ).toBe("ubuntu-rolling-2026.08.18-def456");
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCandidateForPublication(lane, null, {
        candidate_id: "ubuntu-rolling-2026.08.19-abc123",
      }),
    ).toBe("ubuntu-rolling-2026.08.19-abc123");
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_packageCandidateForPublication(lane, null, null),
    ).toBe("ubuntu-rolling-2026.08.19-abc123");
  },
);
m_src_package_validation_mjs_test(
  "merged validation records smoke stages and target results",
  () => {
    const merged = m_src_package_validation_mjs_mergePackageValidation(
      {
        distributions: [
          {
            id: "centos-stream-10",
            package_core: {
              status: "passed",
            },
          },
        ],
      },
      [
        m_src_package_validation_mjs_passed("rocky-10"),
        m_src_package_validation_mjs_passed("almalinux-10"),
      ],
    );
    m_src_package_validation_mjs_expect(merged.smoke_stages.smoke1.status).toBe("passed");
    m_src_package_validation_mjs_expect(merged.smoke_stages.smoke2.targets).toEqual([
      "rocky-10",
      "almalinux-10",
    ]);
    m_src_package_validation_mjs_expect(merged.distributions.map(({ id }) => id)).toEqual([
      "centos-stream-10",
      "rocky-10",
      "almalinux-10",
    ]);
    m_src_package_validation_mjs_expect(
      m_src_package_validation_mjs_mergePackageValidation({}, [
        {
          validation: {},
        },
      ]).distributions,
    ).toEqual([]);
  },
);
m_src_package_validation_mjs_test("smoke-2 records can resume with only incomplete targets", () => {
  const lane = {
    format: "rpm",
  };
  const first = m_src_package_validation_mjs_passed("centos-stream-10");
  const merged = m_src_package_validation_mjs_mergePackageSmoke2Records(lane, [first]);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Passed(first, "centos-stream-10"),
  ).toBe(true);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Passed(
      {
        ...first,
        validation: {
          ...first.validation,
          checks: {},
        },
      },
      "centos-stream-10",
    ),
  ).toBe(false);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Passed(
      {
        ...first,
        validation: {
          ...first.validation,
          checks: {
            ...first.validation.checks,
            install: {
              status: "failed",
            },
          },
        },
      },
      "centos-stream-10",
    ),
  ).toBe(false);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Passed(first, "rocky-10"),
  ).toBe(false);
  m_src_package_validation_mjs_expect(merged.map(({ target_os }) => target_os)).toEqual([
    "centos-stream-10",
  ]);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_mergePackageSmoke2Records(
      lane,
      [first],
      [m_src_package_validation_mjs_passed("rocky-10")],
    ).map(({ target_os }) => target_os),
  ).toEqual(["centos-stream-10", "rocky-10"]);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Passed(null, "centos-stream-10"),
  ).toBe(false);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_mergePackageSmoke2Records(lane, [
      {
        validation: {},
      },
    ]),
  ).toEqual([]);
  m_src_package_validation_mjs_expect(
    m_src_package_validation_mjs_packageSmoke2Complete(
      {
        smoke2: [
          {
            target_os: "centos-stream-10",
            validation: {},
          },
        ],
      },
      lane,
    ),
  ).toBe(false);
});
