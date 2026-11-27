import makeAptRepository from "../src/make/apt-repository.mjs";

await makeAptRepository(process.argv[2], process.argv[3], process.argv[4]);
