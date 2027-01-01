import verifyRpmMetadata from "../rpm-metadata.mjs";

export default async function verifyPackageMetadata(input) {
  if (input.lane.format === "rpm") return verifyRpmMetadata(input);
  throw new Error(`unsupported package format: ${input.lane.format}`);
}
