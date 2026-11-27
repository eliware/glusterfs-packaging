import makeRepository from "../src/make/repository.mjs";

await makeRepository(process.argv[2], process.argv[3]);
