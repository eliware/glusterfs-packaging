import { spawn } from "node:child_process";

export default function runContainerProcess({
  runtime,
  image,
  shellArgs,
  script,
  timeoutMs = 30 * 60 * 1000,
  onStdout = () => {},
  onStderr = () => {},
}) {
  return new Promise((resolve) => {
    const child = spawn(
      runtime,
      ["run", "--rm", "--privileged", "--entrypoint", "bash", image, ...shellArgs, script],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let stdout = "";
    let stderr = "";
    let completed = false;
    let timedOut = false;
    let killTimer;
    const timeoutResult = () => ({
      code: 1,
      stdout,
      stderr: `${stderr}container smoke process timed out after ${timeoutMs} ms`,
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
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      onStdout(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      onStderr(chunk);
    });
    child.once("error", (error) =>
      finish(timedOut ? timeoutResult() : { code: 1, stdout, stderr: error.message }),
    );
    child.once("exit", (code) =>
      finish(timedOut ? timeoutResult() : { code: code ?? 1, stdout, stderr }),
    );
  });
}
