export default function captureContainerOutput(
  child,
  { onStdout = () => {}, onStderr = () => {} } = {},
) {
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
  return {
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
  };
}
