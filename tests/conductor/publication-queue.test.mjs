import { test, expect, jest } from "@jest/globals";
import createPublicationQueue from "../../src/conductor/publication-queue.mjs";

test("serializes successful publication tasks", async () => {
  const events = [];
  const queue = createPublicationQueue({
    runId: "r1",
    log: (value) => events.push(value),
    notifyFailure: jest.fn(),
  });
  const first = queue.enqueuePublication("one", async () => {
    events.push("first task");
    return 1;
  });
  const second = queue.enqueuePublication("two", async () => {
    events.push("second task");
    return 2;
  });
  await expect(first).resolves.toBe(1);
  await expect(second).resolves.toBe(2);
  await queue.waitForPublications();
  expect(events.indexOf("first task")).toBeLessThan(events.indexOf("second task"));
});

test("continues after a failure and records the error", async () => {
  const log = jest.fn();
  const notifyFailure = jest.fn(async () => {});
  const queue = createPublicationQueue({ runId: "r1", log, notifyFailure });
  const first = queue.enqueuePublication("one", async () => {
    throw Object.assign(new Error("failed token=private"), {
      stderr: "private",
      stdout: "private",
    });
  });
  const second = queue.enqueuePublication("two", async () => "ok");
  await expect(first).rejects.toThrow("failed");
  await expect(second).resolves.toBe("ok");
  await queue.waitForPublications();
  expect(queue.errors).toHaveLength(1);
  expect(notifyFailure).toHaveBeenCalledWith("one publication failed", expect.any(Error), [
    { name: "Run", value: "r1" },
  ]);
  expect(log).toHaveBeenCalledWith("one: publication failed");
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
});

test("formats publication errors without message details", async () => {
  const log = jest.fn();
  const queue = createPublicationQueue({ runId: "r1", log, notifyFailure: async () => {} });
  const first = queue.enqueuePublication("one", async () => {
    throw "failed";
  });
  await expect(first).rejects.toBe("failed");
  await queue.waitForPublications();
  expect(log).toHaveBeenCalledWith("one: publication failed");
});
