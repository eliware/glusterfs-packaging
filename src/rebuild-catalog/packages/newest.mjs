const newestFirst = (left, right) =>
  String(right.built || right.generated).localeCompare(String(left.built || left.generated)) ||
  JSON.stringify(left).localeCompare(JSON.stringify(right));
export default function uniqueNewest(records, key) {
  const selected = new Map();
  for (const record of [...records].sort(newestFirst))
    if (!selected.has(key(record))) selected.set(key(record), record);
  return [...selected.values()];
}
