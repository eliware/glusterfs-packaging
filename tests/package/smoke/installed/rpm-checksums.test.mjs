import { test, expect } from "@jest/globals";
import validate from "../../../../src/package/smoke/installed/rpm-checksums.mjs";
import { entry } from "../../../../test-fixtures/installed-package.mjs";

test("checks the local RPM list against the recorded hashes", () => {
  const rpm = entry("glusterfs-1.rpm", Buffer.from("x"));
  const files = [rpm, entry("SHA256SUMS", Buffer.from(rpm.sha256 + "  " + rpm.name))];
  expect(validate(files)).toBeUndefined();
  expect(() => validate([...files, rpm])).toThrow("checksums");
});
