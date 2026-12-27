export default function parseGhcrImages(stdout, packageName, owner) {
  return stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [tag, digest, createdAt] = line.split("\t");
      return {
        package: packageName,
        tag,
        digest,
        createdAt,
        reference: `ghcr.io/${owner}/${packageName}:${tag}`,
      };
    });
}
