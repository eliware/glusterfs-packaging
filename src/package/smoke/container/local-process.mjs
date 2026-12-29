import { spawn } from "node:child_process";
import captureContainerOutput from "./output.mjs";

export default function runLocalContainerProcess({
  runtime,
  image,
  shellArgs,
  script,
  timeoutMs = 30 * 60 * 1000,
  onStdout,
  onStderr,
}) {
  return new Promise((resolve) => {
    const child = spawn(
      runtime,
      [
        "run",
        "--rm",
        "--network",
        process.env.SMOKE_NETWORK || "none",
        "--device=/dev/fuse",
        "--cap-drop=ALL",
        "--cap-add=SYS_ADMIN",
        "--cap-add=DAC_OVERRIDE",
        "--security-opt=no-new-privileges",
        "--entrypoint",
        "bash",
        image,
        ...shellArgs,
        script,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const output = captureContainerOutput(child, { onStdout, onStderr });
    let completed = false;
    let timedOut = false;
    let killTimer;
    const timeoutResult = () => ({
      code: 1,
      stdout: output.stdout,
      stderr: `${output.stderr}container smoke process timed out after ${timeoutMs} ms`,
    });
    const finish = (result) => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      clearTimeout(killTimer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill("SIGTERM");
      } catch {}
      killTimer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {}
        killTimer = setTimeout(() => finish(timeoutResult()), 5_000);
      }, 5_000);
    }, timeoutMs);
    child.once("error", (error) =>
      finish(
        timedOut ? timeoutResult() : { code: 1, stdout: output.stdout, stderr: error.message },
      ),
    );
    child.once("exit", (code) =>
      finish(
        timedOut
          ? timeoutResult()
          : { code: code ?? 1, stdout: output.stdout, stderr: output.stderr },
      ),
    );
  });
}
