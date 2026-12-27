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
    const finish = (result) => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      try {
        child.kill("SIGTERM");
      } catch {}
      finish({
        code: 1,
        stdout,
        stderr: `${stderr}container smoke process timed out after ${timeoutMs} ms`,
      });
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      onStdout(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      onStderr(chunk);
    });
    child.once("error", (error) => finish({ code: 1, stdout, stderr: error.message }));
    child.once("exit", (code) => finish({ code: code ?? 1, stdout, stderr }));
  });
}
