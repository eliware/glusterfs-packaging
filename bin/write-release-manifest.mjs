import writeReleaseManifest from "../src/write/release-manifest.mjs";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1)
  if (process.argv[index].startsWith("--"))
    args.set(process.argv[index].slice(2), process.argv[++index]);

await writeReleaseManifest(args.get("root"), args.get("generation"));
