export default function assertDebChangelogHeader(contents) {
  if (!/^glusterfs \([^)]*\)/m.test(contents))
    throw new Error("Debian changelog has no GlusterFS package version header");
}
