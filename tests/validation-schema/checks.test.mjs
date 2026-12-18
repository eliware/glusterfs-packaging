import { test, expect } from "@jest/globals";
import { PACKAGE_CHECKS } from "../../src/validation-schema/checks.mjs";

test("defines package checks", () => expect(PACKAGE_CHECKS.length).toBeGreaterThan(0));

import {
  test as m_src_validation_schema_mjs_test,
  expect as m_src_validation_schema_mjs_expect,
} from "@jest/globals";
import { CONTAINER_CHECKS as m_src_validation_schema_mjs_CONTAINER_CHECKS } from "../../src/validation-schema/checks.mjs";
import { PACKAGE_CHECKS as m_src_validation_schema_mjs_PACKAGE_CHECKS } from "../../src/validation-schema/checks.mjs";
import { default as m_src_validation_schema_mjs_markPublicationVerified } from "../../src/validation-schema/mark-publication-verified.mjs";
import { default as m_src_validation_schema_mjs_assertValidationRecord } from "../../src/validation-schema/assert-record.mjs";
const m_src_validation_schema_mjs_record = (checks, coreField) => ({
  checks: Object.fromEntries(
    checks.map((check) => [
      check,
      {
        status: "passed",
      },
    ]),
  ),
  distributions: [
    {
      [coreField]: {
        status: "passed",
      },
    },
  ],
});
m_src_validation_schema_mjs_test("package validation requires service_start", () => {
  m_src_validation_schema_mjs_expect(() =>
    m_src_validation_schema_mjs_assertValidationRecord(
      m_src_validation_schema_mjs_record(
        m_src_validation_schema_mjs_PACKAGE_CHECKS.filter((check) => check !== "service_start"),
        "package_core",
      ),
      {
        coreField: "package_core",
        label: "package",
      },
    ),
  ).toThrow(/service_start/);
});
m_src_validation_schema_mjs_test(
  "container validation requires cli_available instead of service_start",
  () => {
    const container = m_src_validation_schema_mjs_record(
      m_src_validation_schema_mjs_CONTAINER_CHECKS,
      "container_core",
    );
    m_src_validation_schema_mjs_expect(() =>
      m_src_validation_schema_mjs_assertValidationRecord(container, {
        coreField: "container_core",
        label: "container",
      }),
    ).not.toThrow();
    delete container.checks.cli_available;
    container.checks.service_start = {
      status: "passed",
    };
    m_src_validation_schema_mjs_expect(() =>
      m_src_validation_schema_mjs_assertValidationRecord(container, {
        coreField: "container_core",
        label: "container",
      }),
    ).toThrow(/cli_available/);
  },
);
m_src_validation_schema_mjs_test(
  "publication verification is recorded for every distribution",
  () => {
    const verified = m_src_validation_schema_mjs_markPublicationVerified({
      checks: {
        install: {
          status: "passed",
        },
        service_start: {
          status: "passed",
        },
        volume_create_mount: {
          status: "passed",
        },
        file_lifecycle: {
          status: "passed",
        },
        volume_unmount_delete: {
          status: "passed",
        },
        service_shutdown: {
          status: "passed",
        },
      },
      distributions: [
        {
          id: "centos-stream-10",
          package_core: {
            status: "passed",
          },
        },
        {
          id: "rocky-10",
          package_core: {
            status: "passed",
          },
        },
      ],
    });
    m_src_validation_schema_mjs_assertValidationRecord(verified, {
      coreField: "package_core",
      label: "package",
    });
    for (const distribution of verified.distributions) {
      m_src_validation_schema_mjs_expect(distribution.repository_integrity).toEqual({
        status: "passed",
        detail: m_src_validation_schema_mjs_expect.any(String),
      });
      m_src_validation_schema_mjs_expect(distribution.provenance_verification).toEqual({
        status: "passed",
        detail: m_src_validation_schema_mjs_expect.any(String),
      });
    }
  },
);
