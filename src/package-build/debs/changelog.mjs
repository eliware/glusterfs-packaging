import path from "node:path";

export default async function updateDebChangelog({ sourceDir, packageVersion, read, write }) {
  const changelog = path.join(sourceDir, "debian/changelog");
  const contents = await read(changelog, "utf8");
  if (!/^glusterfs \([^)]*\)/m.test(contents))
    throw new Error("Debian changelog has no GlusterFS package version header");
  await write(
    changelog,
    contents.replace(/^glusterfs \([^)]*\)/m, `glusterfs (${packageVersion})`),
  );
}
