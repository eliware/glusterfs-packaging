import { expect, jest, test } from "@jest/globals";
import execute from "../../../../src/conductor/package/jobs/execute.mjs";
function setup() {
  return {
    lane: { id: "epel10-stable" },
    fields: { channel: "stable", conductor_run_id: "1" },
    requestId: "2",
    attempt: 1,
    conductorRevision: "a".repeat(40),
    buildArgs: ["PACKAGE_FORMAT=rpm"],
    output: "/out",
    mkdir: jest.fn(),
    rm: jest.fn(),
    run: jest.fn(),
    record: jest.fn(),
    verifyAuthority: jest.fn(),
    verifyStorage: jest.fn(),
    build: jest.fn(),
    cache: jest.fn(async () => jest.fn()),
    inspect: async () => ({ isDirectory: () => true }),
    readdir: async () => [],
    readFile: async () => "",
  };
}
test("stops before cache updates when compilation fails", async () => {
  const input = setup();
  input.build.mockRejectedValue(new Error("failed"));
  await expect(execute(input)).rejects.toThrow("failed");
  expect(input.run).not.toHaveBeenCalled();
  expect(input.rm).toHaveBeenCalledWith("/workspace/build", { force: true, recursive: true });
  expect(input.build.mock.calls[0][0].env).toEqual({
    PATH: process.env.PATH,
    PACKAGE_FORMAT: "rpm",
  });
});
test("blocks output after lease loss", async () => {
  const input = setup();
  input.build.mockImplementation(() => input.verifyAuthority.mockRejectedValue(new Error("lost")));
  await expect(execute(input)).rejects.toThrow("lost");
  expect(input.run).not.toHaveBeenCalled();
});
test("copies verified output and saves the cache only after export checks", async () => {
  const input = setup();
  const save = jest.fn();
  input.cache = async () => save;
  input.inspect = async () => ({ isFile: () => true, isDirectory: () => true, nlink: 1, size: 1 });
  input.readdir = async () => [
    { name: "a.rpm", isFile: () => true, isDirectory: () => false, isSymbolicLink: () => false },
  ];
  input.readFile = async (file) =>
    file.endsWith("hashes")
      ? "2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881  ./a.rpm"
      : Buffer.from("x");
  await expect(execute(input)).resolves.toMatchObject({ run_id: "1" });
  expect(input.run.mock.calls.map((c) => c[0])).toEqual(["rsync", "sha256sum"]);
  expect(save).toHaveBeenCalledTimes(1);
});
test("rejects non-regular checksum files before copying output", async () => {
  const input = setup();
  input.inspect = async () => ({ isDirectory: () => true, isFile: () => false });
  await expect(execute(input)).rejects.toThrow("invalid RPM output");
  expect(input.run).not.toHaveBeenCalled();
});
