import path from "node:path";

export default async function correctSymbols({ readFile, sourceDir, writeFile }) {
  const configureFile = path.posix.join(sourceDir, "configure");
  const lines = (await readFile(configureFile, "utf8")).split("\n");
  const symbolLine = lines.findIndex(
    (line) => line === 'lt_cv_sys_global_symbol_to_cdecl="$SED -n"\\',
  );
  if (symbolLine >= 0 && lines[symbolLine + 1]?.startsWith("$lt_cdecl_hook")) {
    lines.splice(
      symbolLine,
      5,
      "lt_cv_sys_global_symbol_to_cdecl=\"$SED -n -e 's/^T .* \\(.*\\)$/extern int \\1();/p' -e 's/^$symcode$symcode* .* \\(.*\\)$/extern char \\1;/p'\"",
    );
    await writeFile(configureFile, lines.join("\n"));
  }
}
