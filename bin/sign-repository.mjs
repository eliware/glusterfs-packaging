import signingArguments from "../src/sign/repository/arguments.mjs";
import signRepository from "../src/sign/repository.mjs";

await signRepository(...signingArguments());
