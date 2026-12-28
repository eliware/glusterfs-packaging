import path from "node:path";
import assertDebChangelogHeader from "./changelog-header.mjs";

export default async function updateDebChangelog({ sourceDir, packageVersion, read, write }) {
  const changelog = path.join(sourceDir, "debian/changelog");
  const contents = await read(changelog, "utf8");
  assertDebChangelogHeader(contents);
  await write(
    changelog,
    contents.replace(/^glusterfs \([^)]*\)/m, `glusterfs (${packageVersion})`),
  );
}
