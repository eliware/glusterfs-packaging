import publishPackageCandidate from "../src/publish/package-candidate.mjs";

await publishPackageCandidate(process.argv[2], process.argv[3], process.argv[4]);
