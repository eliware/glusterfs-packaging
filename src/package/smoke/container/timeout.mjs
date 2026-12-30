export default function monitorTimeout({ child, output, timeoutMs, resolve }) {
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
    finish(timedOut ? timeoutResult() : { code: 1, stdout: output.stdout, stderr: error.message }),
  );
  child.once("exit", (code) =>
    finish(
      timedOut
        ? timeoutResult()
        : { code: code ?? 1, stdout: output.stdout, stderr: output.stderr },
    ),
  );
}
