export default function formatStatusProgress(report) {
  return `${report.percent ?? 0}% eta=${report.eta || "pending"} log=${report.log || "0/0"}`;
}
