import generateRepositoryIndex from "../src/generate-repository-index.mjs";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1)
  if (process.argv[index].startsWith("--"))
    args.set(process.argv[index].slice(2), process.argv[++index]);

await generateRepositoryIndex(args.get("root"), args.get("output"));
