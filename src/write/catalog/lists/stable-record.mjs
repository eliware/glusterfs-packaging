export default function selectStableRecord(records) {
  return (
    [...records].sort((a, b) =>
      String(b.built || b.generated).localeCompare(String(a.built || a.generated)),
    )[0] || null
  );
}
