import monitorTimeout from "./timeout.mjs";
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
    monitorTimeout({ child, output, timeoutMs, resolve });
  });
}
