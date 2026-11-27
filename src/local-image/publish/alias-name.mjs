export default function aliasImageName(image, alias) {
  const reference = image.split("@", 1)[0];
  const slash = reference.lastIndexOf("/");
  const colon = reference.lastIndexOf(":");
  const repository = colon > slash ? reference.slice(0, colon) : reference;
  return `${repository}:${alias}`;
}
