export default function formatStatusProgress(report) {
  if (report.image_log !== undefined) return `image-log=${report.image_log}`;
  return `${report.percent ?? 0}% eta=${report.eta || "pending"} log=${report.log || "0/0"}`;
}
