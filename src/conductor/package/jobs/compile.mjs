import { spawn } from "node:child_process";
import { open } from "node:fs/promises";

export default async function compile({ root, env, signal, logFile }) {
  const log = await open(logFile, "wx", 0o600);
  try {
    signal?.throwIfAborted();
    await new Promise((resolve, reject) => {
      const child = spawn(
        "bash",
        ["/app/containers/restrict.sh", "bash", "/app/containers/build.sh"],
        {
          cwd: root,
          env,
          detached: true,
          stdio: ["ignore", log.fd, log.fd],
        },
      );
      const stop = () => {
        if (!child.pid) return;
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch (error) {
          if (error.code !== "ESRCH") reject(error);
        }
      };
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        stop();
      }, 3600000);
      signal?.addEventListener("abort", stop, { once: true });
      child.once("error", reject);
      child.once("close", (code, reason) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", stop);
        if (signal?.aborted) reject(signal.reason);
        else if (timedOut) reject(new Error("RPM build timed out"));
        else if (code !== 0) reject(new Error("RPM build failed: " + (reason || code)));
        else resolve();
      });
    });
  } finally {
    await log.close();
  }
}
