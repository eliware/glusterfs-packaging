export default function selectPreviewRecords(records) {
  const ordered = [...records].sort((a, b) =>
    String(b.built || b.generated).localeCompare(String(a.built || a.generated)),
  );
  const unique = new Map();
  for (const record of ordered)
    if (!unique.has(record.candidate)) unique.set(record.candidate, record);
  return [...unique.values()].slice(0, 30);
}
