import { test, expect } from "@jest/globals";
import { METADATA_VERSION } from "../../../src/metadata/version/value.mjs";

test("provides the metadata version", () => expect(METADATA_VERSION).toBeDefined());

import {
  test as m_src_metadata_version_mjs_test,
  expect as m_src_metadata_version_mjs_expect,
} from "@jest/globals";
import { METADATA_VERSION as m_src_metadata_version_mjs_METADATA_VERSION } from "../../../src/metadata/version/value.mjs";
import { default as m_src_metadata_version_mjs_assertMetadataDocument } from "../../../src/metadata/version/assert/document.mjs";
import { default as m_src_metadata_version_mjs_assertMetadataVersion } from "../../../src/metadata/version/assert/version.mjs";
import { default as m_src_metadata_version_mjs_withMetadataVersion } from "../../../src/metadata/version/with-version.mjs";
m_src_metadata_version_mjs_test("metadata writers emit exactly the current version", () => {
  m_src_metadata_version_mjs_expect(
    m_src_metadata_version_mjs_withMetadataVersion({
      schema: 1,
    }),
  ).toEqual({
    schema: 1,
    metadata_version: m_src_metadata_version_mjs_METADATA_VERSION,
  });
});
m_src_metadata_version_mjs_test("legacy and unknown metadata versions are rejected", () => {
  m_src_metadata_version_mjs_expect(() =>
    m_src_metadata_version_mjs_assertMetadataVersion(
      {
        meta_version: "0.1.0",
      },
      "record",
    ),
  ).toThrow(/legacy meta_version/);
  m_src_metadata_version_mjs_expect(() =>
    m_src_metadata_version_mjs_assertMetadataVersion(
      {
        metadata_version: "0.0.1",
      },
      "record",
    ),
  ).toThrow(/unsupported/);
  m_src_metadata_version_mjs_expect(() =>
    m_src_metadata_version_mjs_withMetadataVersion({
      metadata_version: "0.0.1",
    }),
  ).toThrow(/unsupported/);
});
m_src_metadata_version_mjs_test("required metadata fields cannot be absent or empty", () => {
  m_src_metadata_version_mjs_expect(() =>
    m_src_metadata_version_mjs_assertMetadataDocument(
      {
        metadata_version: m_src_metadata_version_mjs_METADATA_VERSION,
      },
      "record",
      ["schema"],
    ),
  ).toThrow(/schema/);
  m_src_metadata_version_mjs_expect(() =>
    m_src_metadata_version_mjs_assertMetadataDocument(
      {
        metadata_version: m_src_metadata_version_mjs_METADATA_VERSION,
        schema: "",
      },
      "record",
      ["schema"],
    ),
  ).toThrow(/schema/);
});
