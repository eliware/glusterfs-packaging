import { test, expect } from "@jest/globals";
import method from "../../src/serialization/iso-timestamp.mjs";
test("exposes the ISO timestamp method", () => expect(typeof method).toBe("function"));
test("formats the current time in UTC", () => {
  expect(method()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
});

import {
  test as m_src_serialization_mjs_test,
  expect as m_src_serialization_mjs_expect,
} from "@jest/globals";
import { default as m_src_serialization_mjs_compactTimestamp } from "../../src/serialization/compact-timestamp.mjs";
import { default as m_src_serialization_mjs_dateStamp } from "../../src/serialization/date-stamp.mjs";
import { default as m_src_serialization_mjs_isoTimestamp } from "../../src/serialization/iso-timestamp.mjs";
import { default as m_src_serialization_mjs_parseJson } from "../../src/serialization/parse-json.mjs";
import { default as m_src_serialization_mjs_stringifyJson } from "../../src/serialization/stringify-json.mjs";
const m_src_serialization_mjs_sampleDate = new Date("2026-08-18T01:02:03.456Z");
m_src_serialization_mjs_test("formats timestamps consistently", () => {
  m_src_serialization_mjs_expect(
    m_src_serialization_mjs_isoTimestamp(m_src_serialization_mjs_sampleDate),
  ).toBe("2026-08-18T01:02:03Z");
  m_src_serialization_mjs_expect(
    m_src_serialization_mjs_compactTimestamp(m_src_serialization_mjs_sampleDate),
  ).toBe("20260818010203456");
  m_src_serialization_mjs_expect(
    m_src_serialization_mjs_dateStamp(m_src_serialization_mjs_sampleDate),
  ).toBe("2026.08.18");
});
m_src_serialization_mjs_test("serializes and parses JSON with a trailing newline", () => {
  const text = m_src_serialization_mjs_stringifyJson({
    answer: 42,
  });
  m_src_serialization_mjs_expect(text).toBe('{\n  "answer": 42\n}\n');
  m_src_serialization_mjs_expect(m_src_serialization_mjs_parseJson(text, "sample")).toEqual({
    answer: 42,
  });
});
m_src_serialization_mjs_test("adds context to invalid JSON errors", () => {
  m_src_serialization_mjs_expect(() => m_src_serialization_mjs_parseJson("{", "sample")).toThrow(
    "sample:",
  );
});
