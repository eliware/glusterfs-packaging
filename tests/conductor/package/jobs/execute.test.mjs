import { test, expect, jest } from "@jest/globals";
import { hash } from "node:crypto";
import fixture, { args } from "../../../../test-fixtures/package-job.mjs";
import execute from "../../../../src/conductor/package/jobs/execute.mjs";
import { entry } from "../../../../test-fixtures/conductor/package-buildkit.mjs";
function input(change = {}) {
  let identity;
  return {
    ...args,
    ...fixture().options,
    conductorRevision: "c".repeat(40),
    output: "/export",
    context: "/context",
    mkdir: jest.fn(),
    rm: jest.fn(),
    run: jest.fn(),
    rename: jest.fn(),
    writeFile: jest.fn(async (file, content) => {
      if (file.endsWith("/request")) identity = content;
    }),
    readFile: jest.fn(async (file) => {
      if (file.endsWith("/complete")) return "job\npod\n" + identity + "\n";
      if (file.endsWith("/hashes")) return hash("sha256", "rpm") + "  ./file.rpm\n";
      return Buffer.from("rpm");
    }),
    readdir: jest.fn(async () => [entry("file.rpm")]),
    inspect: jest.fn(async () => ({
      size: 3,
      nlink: 1,
      isFile: () => true,
      isDirectory: () => true,
    })),
    ...change,
  };
}
test("checks the writer and file bytes before exporting", async () => {
  const o = input();
  await expect(execute(o)).resolves.toMatchObject({
    job_uid: "job",
    pod_uid: "pod",
    run_id: "456",
  });
  expect(o.rename).toHaveBeenLastCalledWith("/work/456/package-123-1/output/packages", "/export");
});
test("rejects retired lanes before export", async () => {
  const o = input({ lane: { id: "debian-stable", distribution: "debian", format: "deb" } });
  await expect(execute(o)).rejects.toThrow();
});
test("rejects late markers, links and altered packages", async () => {
  for (const mutate of [
    (o) => o.readFile.mockResolvedValueOnce("tar").mockResolvedValueOnce("old"),
    (o) => o.inspect.mockResolvedValueOnce({ isFile: () => false }),
    (o) => o.inspect.mockResolvedValueOnce({ isFile: () => true, nlink: 2 }),
    (o) => o.readdir.mockResolvedValue([entry("wrong.rpm")]),
  ]) {
    const o = input();
    mutate(o);
    await expect(execute(o)).rejects.toThrow();
    expect(o.rename).toHaveBeenCalledTimes(1);
  }
});

test("blocks exchange creation and rejects a changed mount before export", async () => {
  const rejected = () => {
    throw new Error("Gluster mount identity mismatch");
  };
  const early = input({ verifyStorage: rejected });
  await expect(execute(early)).rejects.toThrow("Gluster mount");
  for (const fn of [
    early.mkdir,
    early.writeFile,
    early.rename,
    early.run,
    early.request,
    early.record,
    early.rm,
  ])
    expect(fn).not.toHaveBeenCalled();
  const late = input();
  const check = jest.fn(() => {
    if (late.readdir.mock.calls.length) rejected();
    return "fixture:/volume";
  });
  late.verifyStorage = check;
  await expect(execute(late)).rejects.toThrow("Gluster mount");
  expect(late.rename).toHaveBeenCalledTimes(1);
  expect(late.rm).not.toHaveBeenCalled();
});

test("guards exchange creation without a storage override", async () => {
  const options = input({ verifyStorage: undefined });
  await expect(execute(options)).rejects.toThrow(/Gluster|GLUSTER_EXPECTED_SOURCE/);
  expect(options.mkdir).not.toHaveBeenCalled();
});
