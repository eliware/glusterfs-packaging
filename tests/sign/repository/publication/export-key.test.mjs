import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import exportSigningKey from "../../../../src/sign/repository/publication/export-key.mjs";

test("exports the public signing key without GPG_TTY", async () => {
  const createDirectory = jest.fn(async () => {});
  const execute = jest.fn(async () => ({ stdout: "armored-key" }));
  const write = jest.fn(async () => {});
  const environment = { GPG_TTY: "terminal", KEEP: "value" };
  await exportSigningKey({
    key: "release-key",
    root: "/repo",
    environment,
    createDirectory,
    execute,
    write,
  });
  expect(createDirectory).toHaveBeenCalledWith(path.join("/repo", "artifacts/keys"), {
    recursive: true,
  });
  expect(execute).toHaveBeenCalledWith("gpg", ["--armor", "--export", "release-key"], {
    capture: true,
    env: { KEEP: "value" },
  });
  expect(write).toHaveBeenCalledWith(
    path.join("/repo", "artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
    "armored-key",
  );
  expect(environment.GPG_TTY).toBe("terminal");
});
