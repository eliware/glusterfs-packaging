import imageReference from "./reference.mjs";
export default function imageNames(tags) {
  return [tags.exact, ...tags.aliases].map((tag) => imageReference(tag));
}
