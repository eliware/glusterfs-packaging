export default function parseBuildArguments(argumentsList) {
  if (!Array.isArray(argumentsList)) throw new Error("conductor proof requires build arguments");
  const entries = argumentsList.map((argument) => {
    if (typeof argument !== "string")
      throw new Error("conductor proof contains an invalid build argument");
    const separator = argument.indexOf("=");
    if (separator < 1) throw new Error("conductor proof contains an invalid build argument");
    return [argument.slice(0, separator), argument.slice(separator + 1)];
  });
  const args = Object.fromEntries(entries);
  if (Object.keys(args).length !== entries.length)
    throw new Error("conductor proof contains duplicate build arguments");
  return args;
}
