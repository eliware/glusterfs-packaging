function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "pending";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m${String(seconds % 60).padStart(2, "0")}s`;
}

export default formatEta;
