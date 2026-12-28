export default function addCandidateArchiveBytes(totalBytes, nextBytes, maximumBytes) {
  const nextTotal = totalBytes + nextBytes;
  if (nextTotal > maximumBytes) throw new Error("candidate archive exceeds the size limit");
  return nextTotal;
}
