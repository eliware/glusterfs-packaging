import { expect, test } from "@jest/globals";
import auditConfig from "../../src/audit-ghcr-catalog/config.mjs";
test("uses the public catalog defaults or trims the configured list", () => {
  const defaults = auditConfig(undefined, (_, fallback) => fallback);
  expect(defaults.catalogFile).toBe("/var/eliware/glusterfs-repository/metadata/catalog.json");
  expect(defaults.owner).toBe("eliware");
  expect(defaults.packages).toHaveLength(6);
  expect(
    auditConfig({}, (name, fallback) => (name === "GHCR_PACKAGES" ? " a, ,b " : fallback)).packages,
  ).toEqual(["a", "b"]);
});
