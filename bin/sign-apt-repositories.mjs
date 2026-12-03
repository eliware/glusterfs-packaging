import signAptRepositories from "../src/sign/apt/repositories.mjs";

await signAptRepositories(process.argv[2]);
