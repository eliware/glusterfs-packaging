import { test, expect } from "@jest/globals";
import { execFileAsync, repoRoot } from "../../src/lib/values.mjs";
test("provides shared process helpers", () => {
  expect(typeof execFileAsync).toBe("function");
  expect(repoRoot).toContain("glusterfs-packaging");
});

import { test as m_src_lib_mjs_test, expect as m_src_lib_mjs_expect } from "@jest/globals";
import { default as m_src_lib_mjs_env } from "../../src/lib/env.mjs";
import { default as m_src_lib_mjs_required } from "../../src/lib/required.mjs";
m_src_lib_mjs_test("env returns the configured value and falls back when it is absent", () => {
  const key = "GLUSTER_TEST_ENV_VALUE";
  const previous = process.env[key];
  process.env[key] = "configured";
  try {
    m_src_lib_mjs_expect(m_src_lib_mjs_env(key, "fallback")).toBe("configured");
    delete process.env[key];
    m_src_lib_mjs_expect(m_src_lib_mjs_env(key, "fallback")).toBe("fallback");
  } finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
});
m_src_lib_mjs_test("required returns a value and rejects a missing value", () => {
  m_src_lib_mjs_expect(m_src_lib_mjs_required("present", "missing value")).toBe("present");
  m_src_lib_mjs_expect(() => m_src_lib_mjs_required("", "missing value")).toThrow("missing value");
});
