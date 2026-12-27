import { expect, jest, test } from "@jest/globals";
import createRpmRepository from "../../../src/package-build/candidate/rpm-repository.mjs";

test("creates RPM metadata and checksums", async () => {
  const runInteractive = jest.fn();
  const run = jest.fn(async () => ({ stdout: "sums" }));
  const writeFile = jest.fn();
  const input = {
    packageDir: "/rpm",
    readdir: async () => ["z.rpm", "a.rpm"],
    runInteractive,
    run,
    writeFile,
    path: { join: (...parts) => parts.join("/") },
    buildLog: "/log",
  };
  await createRpmRepository(input);
  expect(runInteractive).toHaveBeenCalledWith("createrepo_c", ["--update", "/rpm"], {
    logFile: "/log",
  });
  expect(writeFile).toHaveBeenCalledWith("/rpm/SHA256SUMS", "sums");
  expect(run).toHaveBeenCalledWith("sha256sum", ["a.rpm", "z.rpm"], {
    cwd: "/rpm",
    capture: true,
  });
  await expect(createRpmRepository({ ...input, readdir: async () => [] })).rejects.toThrow(
    "no RPM packages",
  );
});
