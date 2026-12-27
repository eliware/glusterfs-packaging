import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import trace from "./trace.mjs";
export default function runInteractive(command, args = [], options = {}) {
  const suppress = options.suppress || [];
  const filtered = suppress.length > 0 || options.logFile || options.silent;
  return new Promise((resolve, reject) => {
    const started = Date.now();
    void trace("command-start", { command, args, cwd: options.cwd || process.cwd() });
    const buffers = { stdout: "", stderr: "" };
    const logStream = options.logFile ? createWriteStream(options.logFile, { flags: "a" }) : null;
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env || process.env,
      signal: options.signal,
      stdio: filtered
        ? [options.input ? "pipe" : "ignore", "pipe", "pipe"]
        : options.input
          ? ["pipe", "inherit", "inherit"]
          : "inherit",
    });
    const writeFiltered = (stream, name, chunk) => {
      buffers[name] += chunk.toString();
      if (logStream) logStream.write(chunk);
      const lines = buffers[name].split(/\r?\n/);
      buffers[name] = lines.pop() || "";
      for (const line of lines)
        if (!options.silent && !suppress.some((pattern) => pattern.test(line)))
          stream.write(`${line}\n`);
    };
    if (filtered) {
      child.stdout.on("data", (chunk) => writeFiltered(process.stdout, "stdout", chunk));
      child.stderr.on("data", (chunk) => writeFiltered(process.stderr, "stderr", chunk));
    }
    if (options.input) {
      child.stdin.write(options.input);
      child.stdin.end();
    }
    child.once("error", (error) => {
      error.command = command;
      error.args = args;
      error.stdout = buffers.stdout;
      error.stderr = buffers.stderr;
      const finish = () =>
        void trace("command-end", {
          command,
          args,
          durationMs: Date.now() - started,
          error: error.message,
          stdout: buffers.stdout,
          stderr: buffers.stderr,
        }).finally(() => reject(error));
      if (logStream) logStream.end(finish);
      else finish();
    });
    child.once("exit", (code, signal) => {
      if (filtered && !options.silent) {
        for (const [name, buffer] of Object.entries(buffers))
          if (buffer && !suppress.some((pattern) => pattern.test(buffer)))
            (name === "stdout" ? process.stdout : process.stderr).write(buffer);
      }
      const finish = () => {
        void trace("command-end", {
          command,
          args,
          exitCode: code,
          signal,
          durationMs: Date.now() - started,
          stdout: buffers.stdout,
          stderr: buffers.stderr,
        });
        if (code === 0) resolve({ stdout: buffers.stdout, stderr: buffers.stderr });
        else {
          const commandLine = [command, ...args].join(" ");
          const summarize = (value) => {
            const text = value.trim();
            if (!text) return "";
            return text.length > 4000 ? `${text.slice(-4000)} (last 4000 characters)` : text;
          };
          const error = new Error(
            `${commandLine} exited with ${code ?? signal}` +
              (summarize(buffers.stderr)
                ? `: ${summarize(buffers.stderr)}`
                : summarize(buffers.stdout)
                  ? `: ${summarize(buffers.stdout)}`
                  : ""),
          );
          error.code = code;
          error.signal = signal;
          error.command = command;
          error.args = args;
          error.stdout = buffers.stdout;
          error.stderr = buffers.stderr;
          reject(error);
        }
      };
      if (logStream) logStream.end(finish);
      else finish();
    });
  });
}
