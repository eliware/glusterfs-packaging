import { test, expect } from "@jest/globals";
import compareVersions from "../../../src/metadata/migrations/compare-versions.mjs";

test("compares numeric version components", () => {
  expect(compareVersions("2.0.0", "1.9.9")).toBeGreaterThan(0);
  expect(compareVersions("1.3.0", "1.2.9")).toBeGreaterThan(0);
  expect(compareVersions("1.2.4", "1.2.3")).toBeGreaterThan(0);
  expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
});

test("orders release versions after prereleases and sorts prerelease labels", () => {
  expect(compareVersions("1.2.3", "1.2.3-rc.1")).toBeGreaterThan(0);
  expect(compareVersions("1.2.3-alpha", "1.2.3")).toBeLessThan(0);
  expect(compareVersions("1.2.3-alpha", "1.2.3-beta")).toBeLessThan(0);
});

import {
  test as m_src_metadata_migrations_mjs_test,
  expect as m_src_metadata_migrations_mjs_expect,
} from "@jest/globals";
import { default as m_src_metadata_migrations_mjs_migrateMetadata } from "../../../src/metadata/migrations/migrate.mjs";
import { METADATA_VERSION as m_src_metadata_migrations_mjs_METADATA_VERSION } from "../../../src/metadata/version/value.mjs";
m_src_metadata_migrations_mjs_test(
  "application-only releases do not advance the persisted marker",
  async () => {
    const source = {
      metadata_version: m_src_metadata_migrations_mjs_METADATA_VERSION,
      schema: 1,
      value: "unchanged",
    };
    const result = await m_src_metadata_migrations_mjs_migrateMetadata(source);
    m_src_metadata_migrations_mjs_expect(result).toEqual({
      document: source,
      changed: false,
    });
  },
);
m_src_metadata_migrations_mjs_test(
  "new metadata uses the latest schema marker rather than package version",
  () => {
    m_src_metadata_migrations_mjs_expect(m_src_metadata_migrations_mjs_METADATA_VERSION).toBe(
      "0.1.0",
    );
  },
);
