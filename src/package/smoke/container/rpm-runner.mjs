import recordContainerSmokeRun from "./runner.mjs";
import recordContainerSmokeResult from "./record.mjs";

export default async function recordRpmContainerSmokeRun({
  distribution,
  write,
  record = (input) => recordContainerSmokeResult({ ...input, write }),
  ...run
}) {
  const target = {
    "centos-stream": { id: "centos-stream-10", label: "CentOS Stream 10" },
    rocky: { id: "rocky-10", label: "Rocky Linux 10" },
    alma: { id: "almalinux-10", label: "AlmaLinux 10" },
    oracle: { id: "oracle-linux-10", label: "Oracle Linux 10" },
  }[distribution] || { id: distribution, label: distribution };
  return recordContainerSmokeRun({
    ...run,
    distribution: target.id,
    label: target.label,
    repositoryDetail: "verified by the conductor against the package repository",
    provenanceDetail: "generated and verified by the conductor after image publication",
    record,
  });
}
