export default function buildCatalogImages(records, failedImages) {
  const successfulImages = records.filter(
    (record) =>
      record.image?.repository &&
      record.image?.digest &&
      (() => {
        const target = imageTarget({
          ...record,
          candidate: record.image.package_candidate,
          distribution: record.image.distribution,
        });
        const failedAt = target ? failedImages.get(target) : null;
        return !failedAt || String(record.built || record.generated) > failedAt;
      })(),
  );
  const newestFirst = (left, right) =>
    String(right.built || right.generated).localeCompare(String(left.built || left.generated)) ||
    JSON.stringify(left).localeCompare(JSON.stringify(right));
  const selected = new Map();
  for (const record of [...successfulImages].sort(newestFirst))
    if (!selected.has(record.image.digest)) selected.set(record.image.digest, record);
  return [...selected.values()].sort(newestFirst);
}
import imageTarget from "./image-target.mjs";
