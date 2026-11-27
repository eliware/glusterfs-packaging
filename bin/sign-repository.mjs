import signRepository from "../src/sign/repository.mjs";

await signRepository(process.argv[2], process.argv[3]);
