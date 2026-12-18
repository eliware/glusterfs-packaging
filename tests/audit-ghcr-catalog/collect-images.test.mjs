import { test, expect } from "@jest/globals";
import collectCatalogImages from "../../src/audit-ghcr-catalog/collect-images.mjs";

test("collects matching GHCR references recursively", () => {
  expect(
    collectCatalogImages({
      artifacts: [
        { reference: "ghcr.io/eliware/gluster:11.2" },
        { reference: "docker.io/library/alpine:3" },
        null,
        3,
      ],
    }),
  ).toEqual(new Set(["ghcr.io/eliware/gluster:11.2"]));
});

test("adds references to a supplied set and ignores non-string values", () => {
  const output = new Set(["ghcr.io/eliware/existing:tag"]);
  const result = collectCatalogImages(
    [{ reference: "ghcr.io/eliware/gluster:stable" }, { reference: 7 }, "text"],
    output,
  );
  expect(result).toBe(output);
  expect(output).toEqual(
    new Set(["ghcr.io/eliware/existing:tag", "ghcr.io/eliware/gluster:stable"]),
  );
});

import {
  test as m_src_audit_ghcr_catalog_mjs_test,
  expect as m_src_audit_ghcr_catalog_mjs_expect,
} from "@jest/globals";
import { default as m_src_audit_ghcr_catalog_mjs_collectCatalogImages } from "../../src/audit-ghcr-catalog/collect-images.mjs";
m_src_audit_ghcr_catalog_mjs_test("collects GHCR references from nested catalog metadata", () => {
  const images = m_src_audit_ghcr_catalog_mjs_collectCatalogImages({
    image: {
      reference: "ghcr.io/eliware/alma10-gluster:11.2",
    },
    nested: [
      {
        reference: "ghcr.io/eliware/ubuntu24-gluster:stable",
      },
    ],
  });
  m_src_audit_ghcr_catalog_mjs_expect([...images].sort()).toEqual([
    "ghcr.io/eliware/alma10-gluster:11.2",
    "ghcr.io/eliware/ubuntu24-gluster:stable",
  ]);
});
m_src_audit_ghcr_catalog_mjs_test("ignores non-GHCR references and duplicates", () => {
  const images = m_src_audit_ghcr_catalog_mjs_collectCatalogImages({
    a: {
      reference: "docker.io/library/ubuntu:24.04",
    },
    b: {
      reference: "ghcr.io/eliware/alma10-gluster:11.2",
    },
    c: {
      reference: "ghcr.io/eliware/alma10-gluster:11.2",
    },
  });
  m_src_audit_ghcr_catalog_mjs_expect([...images]).toEqual(["ghcr.io/eliware/alma10-gluster:11.2"]);
});
