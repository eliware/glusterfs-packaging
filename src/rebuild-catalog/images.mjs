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
  return Array.from(
    new Map(successfulImages.map((record) => [record.image.digest, record])).values(),
  ).sort((left, right) => String(right.built).localeCompare(String(left.built)));
}
import imageTarget from "./image-target.mjs";
