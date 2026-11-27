import { expect, test } from "@jest/globals";
import readCandidateOptions from "../../../src/publish/candidate/options.mjs";

const env =
  (values = {}) =>
  (name, fallback) =>
    values[name] ?? fallback;

test("candidate options read RPM and package publication settings", () => {
  expect(
    readCandidateOptions(
      ["node", "script", "stable", "candidate", "-"],
      env({
        DEB_ROOT: "/candidate/deb",
        PACKAGE_ONLY: "1",
        PACKAGE_FORMAT: "deb",
        RPM_ONLY: "1",
      }),
    ),
  ).toMatchObject({
    candidate: "candidate",
    debRoot: "/candidate/deb",
    mode: "stable",
    packageFormat: "deb",
    packageOnly: true,
    rpmDir: "",
    rpmOnly: true,
  });
});

test("candidate options reject a missing candidate source", () => {
  expect(() => readCandidateOptions(["node", "script"], env())).toThrow("usage:");
});

test("uses stable defaults for an RPM candidate", () => {
  expect(readCandidateOptions(["node", "script", "", "candidate", "/rpms"], env())).toMatchObject({
    candidate: "candidate",
    debRoot: "",
    digest: "unknown",
    image: "unknown",
    mode: "stable",
    packageOnly: false,
    rpmDir: "/rpms",
    rpmOnly: false,
    version: "stable",
  });
});

test("allows a DEB-only candidate without an RPM directory", () => {
  expect(
    readCandidateOptions(
      ["node", "script", "testing", "candidate", "-"],
      env({ DEB_ROOT: "/debs" }),
    ),
  ).toMatchObject({ mode: "testing", candidate: "candidate", rpmDir: "", debRoot: "/debs" });
});
