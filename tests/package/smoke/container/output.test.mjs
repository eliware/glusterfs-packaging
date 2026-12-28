import { PassThrough } from "node:stream";
import { expect, jest, test } from "@jest/globals";
import captureContainerOutput from "../../../../src/package/smoke/container/output.mjs";

test("buffers and forwards stdout and stderr chunks", () => {
  const child = { stdout: new PassThrough(), stderr: new PassThrough() };
  const onStdout = jest.fn();
  const onStderr = jest.fn();
  const output = captureContainerOutput(child, { onStdout, onStderr });
  child.stdout.write("out");
  child.stderr.write("err");
  expect(output).toMatchObject({ stdout: "out", stderr: "err" });
  expect(onStdout).toHaveBeenCalledWith(Buffer.from("out"));
  expect(onStderr).toHaveBeenCalledWith(Buffer.from("err"));
  const emptyChild = { stdout: new PassThrough(), stderr: new PassThrough() };
  const emptyOutput = captureContainerOutput(emptyChild);
  emptyChild.stdout.write("default");
  emptyChild.stderr.write("callback");
  expect(emptyOutput).toMatchObject({ stdout: "default", stderr: "callback" });
});
