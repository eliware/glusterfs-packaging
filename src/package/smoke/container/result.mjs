export default function createContainerSmokeResult({ code, stdout, stderr }) {
  const exitCode = code ?? 1;
  const status = exitCode === 0 ? "passed" : "failed";
  const detail = `${stdout}${stderr}`.trim().split(/\r?\n/).slice(-3).join("; ") || "no detail";
  return { exitCode, status, detail };
}
