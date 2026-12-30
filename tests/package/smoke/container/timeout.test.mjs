import { EventEmitter } from "node:events";
import { expect, test, jest } from "@jest/globals";
import monitorTimeout from "../../../../src/package/smoke/container/timeout.mjs";
test("cancels escalation when the process exits after SIGTERM", () => {
  jest.useFakeTimers();
  try {
    const child = new EventEmitter();
    child.kill = jest.fn();
    const resolve = jest.fn();
    monitorTimeout({ child, output: { stdout: "", stderr: "" }, timeoutMs: 10, resolve });
    jest.advanceTimersByTime(10);
    child.emit("exit", 0);
    jest.runAllTimers();
    expect(child.kill).toHaveBeenCalledTimes(1);
    expect(child.kill).toHaveBeenCalledWith("SIGTERM");
    expect(resolve).toHaveBeenCalledWith(expect.objectContaining({ code: 1 }));
  } finally {
    jest.useRealTimers();
  }
});
