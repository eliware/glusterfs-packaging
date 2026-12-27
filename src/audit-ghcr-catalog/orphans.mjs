export default function findOrphanImages(ghcrImages, catalogImages) {
  return ghcrImages.filter(({ reference }) => !catalogImages.has(reference));
}
