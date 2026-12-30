import { once } from "node:events";
import { finished } from "node:stream/promises";
import sanitizeBuildLog from "../conductor/run/package/buildkit/sanitize-log.mjs";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { execFileAsync } from "./values.mjs";
import trace from "./trace.mjs";
export default async function run(command, args = [], options = {}) {
  if (options.stream) {
    const logStream = options.logFile ? createWriteStream(options.logFile, { flags: "a" }) : null;
    if (logStream) {
      try {
        await once(logStream, "open");
      } catch (error) {
        error.logOpenFailed = true;
        throw error;
      }
    }
    const closed = logStream && finished(logStream).catch((error) => error);
    let result, failure;
    try {
      result = await new Promise((resolve, reject) => {
        const started = Date.now();
        void trace("command-start", { command });

        const child = spawn(command, args, {
          cwd: options.cwd,
          env: options.env || process.env,
          stdio: ["ignore", "pipe", "pipe"],
          signal: options.signal,
        });
        let stdout = "";
        let stderr = "";
        const record = (chunk, name) => {
          if (logStream && !logStream.destroyed) logStream.write(chunk);
          if (options.captureStream !== false) {
            if (name === "stdout") stdout += chunk;
            else stderr += chunk;
          }
          if (!options.silent) (name === "stdout" ? process.stdout : process.stderr).write(chunk);
        };
        child.stdout.on("data", (chunk) => {
          record(chunk, "stdout");
        });
        child.stderr.on("data", (chunk) => {
          record(chunk, "stderr");
        });
        child.once("error", reject);
        child.once("close", (code, signal) => {
          void trace("command-end", {
            command,
            exitCode: code,
            signal,
            durationMs: Date.now() - started,
            stdout,
            stderr,
          });
          if (code === 0) resolve({ stdout, stderr });
          else {
            const error = new Error(
              `${command} exited with ${code ?? signal}${stderr.trim() ? `: ${stderr.trim()}` : ""}`,
            );
            error.code = code;
            error.signal = signal;
            error.stdout = stdout;
            error.stderr = stderr;
            reject(error);
          }
        });
      });
    } finally {
      if (logStream) {
        logStream.end();
        failure = await closed;
      }
    }
    if (failure) throw failure;
    return result;
  }
  const started = Date.now();
  void trace("command-start", { command });
  let result;
  try {
    result = await execFileAsync(command, args, {
      cwd: options.cwd,
      env: options.env || process.env,
      maxBuffer: 64 * 1024 * 1024,
      timeout: options.timeout,
      signal: options.signal,
    });
  } catch (cause) {
    const error =
      command === "skopeo"
        ? Object.assign(new Error(sanitizeBuildLog(cause.stderr || cause.message).trim()), {
            code: cause.code,
            signal: cause.signal,
          })
        : cause;
    await trace("command-end", {
      command,
      exitCode: error.code,
      signal: error.signal,
      durationMs: Date.now() - started,
      stdout: options.sensitive ? "" : error.stdout || "",
      stderr: options.sensitive ? "" : error.stderr || "",
      error: options.sensitive ? "sensitive command failed" : error.message,
    });
    throw error;
  }
  const { stdout, stderr } = result;
  await trace("command-end", {
    command,
    exitCode: 0,
    durationMs: Date.now() - started,
    stdout: options.sensitive ? "" : stdout,
    stderr: options.sensitive ? "" : stderr,
  });
  if (options.capture) return { stdout, stderr };
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  return { stdout, stderr };
}
