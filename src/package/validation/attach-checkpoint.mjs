export default function attachPublishedPackageCheckpoint(checkpoint, packageCheckpoint) {
  return { ...checkpoint, package: packageCheckpoint };
}
