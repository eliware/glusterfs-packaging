import path from "node:path";

export default async function updateDebChangelog({ sourceDir, packageVersion, read, write }) {
  const changelog = path.join(sourceDir, "debian/changelog");
  const contents = await read(changelog, "utf8");
  await write(
    changelog,
    contents.replace(/^glusterfs \([^)]*\)/m, `glusterfs (${packageVersion})`),
  );
}
