export default function compareStatusReports(left, right) {
  return String(left.sort_key || left.label || "").localeCompare(
    String(right.sort_key || right.label || ""),
  );
}
