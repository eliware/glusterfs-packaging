import { afterEach, test, expect, jest } from "@jest/globals";

const fs = { appendFile: jest.fn(async () => {}) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: trace } = await import("../../src/lib/trace.mjs");
const originalTracePath = process.env.CONDUCTOR_TRACE_LOG;

afterEach(() => {
  if (originalTracePath === undefined) delete process.env.CONDUCTOR_TRACE_LOG;
  else process.env.CONDUCTOR_TRACE_LOG = originalTracePath;
  fs.appendFile.mockReset();
});

test("skips tracing when the trace path is unset", async () => {
  delete process.env.CONDUCTOR_TRACE_LOG;
  await trace("package-built");
  expect(fs.appendFile).not.toHaveBeenCalled();
});

test("appends a timestamped event and its fields", async () => {
  process.env.CONDUCTOR_TRACE_LOG = "/state/trace.jsonl";
  await trace("package-built", { lane: "rpm-stable" });
  const [file, line] = fs.appendFile.mock.calls[0];
  expect(file).toBe("/state/trace.jsonl");
  expect(JSON.parse(line)).toMatchObject({
    pid: process.pid,
    event: "package-built",
    lane: "rpm-stable",
  });
  expect(line.endsWith("\n")).toBe(true);
});

test("ignores trace write failures", async () => {
  process.env.CONDUCTOR_TRACE_LOG = "/state/trace.jsonl";
  fs.appendFile.mockRejectedValueOnce(new Error("disk unavailable"));
  await expect(trace("package-built")).resolves.toBeUndefined();
});
