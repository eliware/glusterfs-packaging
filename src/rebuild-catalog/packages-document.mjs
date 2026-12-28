import path from "node:path";

export default async function writePackagesDocument({
  root,
  packages,
  now = () => new Date(),
  write,
}) {
  await write(path.join(root, "metadata/packages.json"), {
    schema: 1,
    generated: now().toISOString(),
    packages,
  });
}
