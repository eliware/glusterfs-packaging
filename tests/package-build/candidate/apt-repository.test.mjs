import { expect, jest, test } from "@jest/globals";
import createAptRepository from "../../../src/package-build/candidate/apt-repository.mjs";

test("runs APT repository creation in the builder", async () => {
  const runInBuilder = jest.fn();
  await createAptRepository({
    runInBuilder,
    commonMounts: [],
    suite: "bookworm",
    builderImage: "builder",
    smokePackageDir: "/deb",
    buildLog: "/log",
  });
  expect(runInBuilder).toHaveBeenCalledWith(
    expect.arrayContaining([
      "DEB_SUITE=bookworm",
      "/packaging/bin/make-apt-repository.mjs",
      "/deb",
    ]),
    { logFile: "/log" },
  );
});
