export default function selectCatalogRecords({ stableRecords, previewRecords }) {
  const byDate = (items) =>
    [...items].sort((a, b) =>
      String(b.built || b.generated).localeCompare(String(a.built || a.generated)),
    );
  const stable = byDate(stableRecords)[0] || null;
  const uniquePreviews = new Map();
  for (const item of byDate(previewRecords))
    if (!uniquePreviews.has(item.candidate)) uniquePreviews.set(item.candidate, item);
  const previews = [...uniquePreviews.values()].slice(0, 30);
  return { stable, previews };
}
