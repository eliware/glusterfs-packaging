import commitPublication from "../commit-publication.mjs";

export default async function cleanupPublication(options) {
  return commitPublication(options);
}
