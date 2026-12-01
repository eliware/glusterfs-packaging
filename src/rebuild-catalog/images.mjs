export default function buildCatalogImages(records, failedImages) {
  const successfulImages = records.filter(
    (record) =>
      record.image?.repository &&
      record.image?.digest &&
      (() => {
        const failedAt = failedImages.get(
          `${record.image.package_candidate}:${record.image.distribution}`,
        );
        return !failedAt || String(record.built || record.generated) > failedAt;
      })(),
  );
  return Array.from(
    new Map(successfulImages.map((record) => [record.image.digest, record])).values(),
  ).sort((left, right) => String(right.built).localeCompare(String(left.built)));
}
