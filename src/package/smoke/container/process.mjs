import { spawn } from "node:child_process";

export default function runContainerProcess({
  runtime,
  image,
  shellArgs,
  script,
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
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      onStdout(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      onStderr(chunk);
    });
    child.once("error", (error) => resolve({ code: 1, stdout, stderr: error.message }));
    child.once("exit", (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}
