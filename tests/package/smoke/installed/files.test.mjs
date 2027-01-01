import { test, expect } from "@jest/globals";
import validate from "../../../../src/package/smoke/installed/files.mjs";
import {
  entry,
  pkg,
  index,
  environment,
  files,
} from "../../../../test-fixtures/installed-package.mjs";

test("checks the direct build identity before accepting the RPM index", () => {
  expect(validate({ environment, files, format: "rpm" })).toBeUndefined();
  expect(() =>
    validate({
      environment: { ...environment, CONDUCTOR_SOURCE_REVISION: "wrong" },
      files,
      format: "rpm",
    }),
  ).toThrow("identity");
});
test("checks the local repository index", () => {
  const local = {
    LOCAL_PACKAGE_BUILD: "1",
    PACKAGE_VERSION: "1",
    SMOKE_DISTRIBUTION: "centos-stream-10",
  };
  expect(validate({ environment: local, files: [pkg, index], format: "rpm" })).toBeUndefined();
  const rpm = entry("glusterfs-1.rpm", Buffer.from("x"));
  const input = {
    environment: local,
    files: [rpm, entry("SHA256SUMS", Buffer.from(rpm.sha256 + "  " + rpm.name))],
    format: "rpm",
  };
  expect(validate(input)).toBeUndefined();
});
