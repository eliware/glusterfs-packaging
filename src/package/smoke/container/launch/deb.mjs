import recordContainerSmokeRun from "../runner.mjs";
import recordContainerSmokeResult from "../record.mjs";

export default function recordDebSmokeOutput({
  output,
  runId,
  resultFile,
  distribution,
  write,
  log,
  setExitCode,
}) {
  const target =
    distribution === "ubuntu"
      ? { id: "ubuntu-noble", label: "Ubuntu 24.04 (noble)" }
      : { id: "debian-bookworm", label: "Debian 12 (bookworm)" };
  return recordContainerSmokeRun({
    ...output,
    runId,
    resultFile,
    distribution: target.id,
    label: target.label,
    repositoryDetail: "verified by the conductor",
    provenanceDetail: "verified by the conductor",
    record: (input) => recordContainerSmokeResult({ ...input, write }),
    log,
    setExitCode,
  });
}
