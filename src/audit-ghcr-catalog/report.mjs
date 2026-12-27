export default function formatGhcrCatalogAuditReport({ catalogImages, ghcrImages, orphans }) {
  const rows = [...orphans]
    .sort((left, right) => left.reference.localeCompare(right.reference))
    .map((image) => `${image.reference}\t${image.createdAt}\t${image.digest}`);
  return [
    `Catalog images: ${catalogImages.size}`,
    `GHCR tagged images checked: ${ghcrImages.length}`,
    `Orphans: ${orphans.length ? orphans.length : "none"}`,
    ...rows,
  ].join("\n");
}
