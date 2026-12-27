export default function mergeImageRecords({ previousImages = [], stableRecords, previewRecords }) {
  return Array.from(
    new Map(
      [
        ...previousImages,
        ...stableRecords.filter((item) => item.image),
        ...previewRecords.filter((item) => item.image),
      ]
        .filter((item) => item?.image?.repository && item?.image?.digest)
        .map((item) => [item.image.digest, item]),
    ).values(),
  ).sort((a, b) => String(b.built).localeCompare(String(a.built)));
}
