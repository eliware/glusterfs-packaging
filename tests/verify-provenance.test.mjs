import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import verifyProvenance from "../src/verify-provenance.mjs";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const makeFixture = ({ filePath = "package.rpm", contents = Buffer.from("package") } = {}) => {
  const directory = path.resolve("/provenance");
  const checksums = `${hash(contents)}  ${filePath}\n`;
  const record = {
    record: { kind: "package" },
    files: [{ path: filePath, size: contents.length, sha256: hash(contents) }],
    checksums_sha256: hash(checksums),
  };
  const files = new Map([
    [path.join(directory, "provenance.json"), JSON.stringify(record)],
    [path.join(directory, "checksums.sha256"), checksums],
    [path.resolve(directory, filePath), contents],
    [path.join(directory, "provenance.json.asc"), Buffer.from("signature")],
  ]);
  const readFile = jest.fn(async (file, encoding) => {
    if (!files.has(file)) throw Object.assign(new Error(`missing ${file}`), { code: "ENOENT" });
    const value = files.get(file);
    return encoding === "utf8" ? value.toString() : Buffer.from(value);
  });
  const stat = jest.fn(async (file) => {
    if (!files.has(file)) throw Object.assign(new Error(`missing ${file}`), { code: "ENOENT" });
    return { size: files.get(file).length };
  });
  return { directory, files, readFile, stat, realpath: jest.fn(async (file) => file) };
};

test("verifies payload hashes, checksums, and the detached signature", async () => {
  const fixture = makeFixture();
  const run = jest.fn(async () => {});
  const log = jest.fn();
  await verifyProvenance(fixture.directory, {
    readFile: fixture.readFile,
    stat: fixture.stat,
    realpath: fixture.realpath,
    run,
    log,
  });
  expect(run).toHaveBeenCalledWith("gpg", [
    "--batch",
    "--verify",
    path.join(fixture.directory, "provenance.json.asc"),
    path.join(fixture.directory, "provenance.json"),
  ]);
  expect(log).toHaveBeenCalledWith("Verified provenance for package");
});

test("uses the configured package tree when the command line names one", async () => {
  const fixture = makeFixture();
  const tree = path.resolve("/package-tree");
  const payload = fixture.files.get(path.resolve(fixture.directory, "package.rpm"));
  fixture.files.set(path.resolve(tree, "package.rpm"), payload);
  const originalArgv = process.argv;
  process.argv = ["node", "verify-provenance.mjs", fixture.directory, "--tree-root", tree];
  try {
    await verifyProvenance(fixture.directory, {
      readFile: fixture.readFile,
      stat: fixture.stat,
      realpath: fixture.realpath,
      run: jest.fn(async () => {}),
      log: jest.fn(),
    });
  } finally {
    process.argv = originalArgv;
  }
});

test("uses the provenance directory for assets and permits unsigned development records", async () => {
  const fixture = makeFixture({ filePath: "assets/build.log", contents: Buffer.from("log") });
  fixture.files.delete(path.join(fixture.directory, "provenance.json.asc"));
  const warn = jest.fn();
  await verifyProvenance(fixture.directory, {
    readFile: fixture.readFile,
    stat: fixture.stat,
    realpath: fixture.realpath,
    environment: { ALLOW_UNSIGNED_PROVENANCE: "1", PROVENANCE_MODE: "development" },
    warn,
    log: jest.fn(),
  });
  expect(warn).toHaveBeenCalledWith(expect.stringContaining("Signature verification skipped"));
  expect(fixture.readFile).toHaveBeenCalledWith(path.join(fixture.directory, "assets/build.log"));
});

test("rejects an asset path that resolves through a symlink outside provenance", async () => {
  const fixture = makeFixture({ filePath: "assets/build.log", contents: Buffer.from("log") });
  fixture.realpath.mockImplementation(async (file) =>
    file === path.join(fixture.directory, "assets/build.log") ? "/outside/build.log" : file,
  );
  await expect(
    verifyProvenance(fixture.directory, {
      readFile: fixture.readFile,
      stat: fixture.stat,
      realpath: fixture.realpath,
      environment: { ALLOW_UNSIGNED_PROVENANCE: "1", PROVENANCE_MODE: "development" },
    }),
  ).rejects.toThrow("provenance path escapes its root");
});

test("rejects an absent directory, malformed checksum, and invalid paths", async () => {
  const originalArgv = process.argv;
  process.argv = ["node", "verify-provenance.mjs"];
  try {
    await expect(verifyProvenance()).rejects.toThrow("usage: verify-provenance.mjs PROVENANCE_DIR");
  } finally {
    process.argv = originalArgv;
  }
  const malformed = makeFixture();
  malformed.files.set(path.join(malformed.directory, "checksums.sha256"), "bad line\n");
  await expect(
    verifyProvenance(malformed.directory, {
      readFile: malformed.readFile,
      stat: malformed.stat,
      realpath: malformed.realpath,
    }),
  ).rejects.toThrow("invalid checksum line: bad line");
  for (const filePath of [".", "../outside", "folder/../../outside", "folder\\file", "..outside"]) {
    const fixture = makeFixture({ filePath });
    await expect(
      verifyProvenance(fixture.directory, {
        readFile: fixture.readFile,
        stat: fixture.stat,
        realpath: fixture.realpath,
      }),
    ).rejects.toThrow();
  }
  const emptyPath = makeFixture();
  const emptyRecord = JSON.parse(
    emptyPath.files.get(path.join(emptyPath.directory, "provenance.json")),
  );
  emptyRecord.files[0].path = "";
  emptyRecord.checksums_sha256 = hash("");
  emptyPath.files.set(
    path.join(emptyPath.directory, "provenance.json"),
    JSON.stringify(emptyRecord),
  );
  emptyPath.files.set(path.join(emptyPath.directory, "checksums.sha256"), "");
  await expect(
    verifyProvenance(emptyPath.directory, {
      readFile: emptyPath.readFile,
      stat: emptyPath.stat,
      realpath: emptyPath.realpath,
    }),
  ).rejects.toThrow("invalid provenance path:");
  const unlisted = makeFixture();
  const manifest = unlisted.files.get(path.join(unlisted.directory, "checksums.sha256"));
  const additional = `${hash("extra")}  extra.rpm\n`;
  unlisted.files.set(path.join(unlisted.directory, "checksums.sha256"), manifest + additional);
  await expect(
    verifyProvenance(unlisted.directory, {
      readFile: unlisted.readFile,
      stat: unlisted.stat,
      realpath: unlisted.realpath,
    }),
  ).rejects.toThrow("checksum manifest contains unlisted file: extra.rpm");
});

test("rejects checksum and payload mismatches", async () => {
  const badEntry = makeFixture();
  const badChecksums = `${"0".repeat(64)}  package.rpm\n`;
  const badEntryRecord = JSON.parse(
    badEntry.files.get(path.join(badEntry.directory, "provenance.json")),
  );
  badEntryRecord.checksums_sha256 = hash(badChecksums);
  badEntry.files.set(
    path.join(badEntry.directory, "provenance.json"),
    JSON.stringify(badEntryRecord),
  );
  badEntry.files.set(path.join(badEntry.directory, "checksums.sha256"), badChecksums);
  await expect(
    verifyProvenance(badEntry.directory, {
      readFile: badEntry.readFile,
      stat: badEntry.stat,
      realpath: badEntry.realpath,
    }),
  ).rejects.toThrow("checksum manifest mismatch: package.rpm");
  const badManifest = makeFixture();
  const alteredRecord = JSON.parse(
    badManifest.files.get(path.join(badManifest.directory, "provenance.json")),
  );
  alteredRecord.checksums_sha256 = "0".repeat(64);
  badManifest.files.set(
    path.join(badManifest.directory, "provenance.json"),
    JSON.stringify(alteredRecord),
  );
  await expect(
    verifyProvenance(badManifest.directory, {
      readFile: badManifest.readFile,
      stat: badManifest.stat,
      realpath: badManifest.realpath,
    }),
  ).rejects.toThrow("checksum manifest digest does not match provenance");
  const badPayload = makeFixture();
  badPayload.files.set(path.resolve(badPayload.directory, "package.rpm"), Buffer.from("changed"));
  await expect(
    verifyProvenance(badPayload.directory, {
      readFile: badPayload.readFile,
      stat: badPayload.stat,
      realpath: badPayload.realpath,
    }),
  ).rejects.toThrow("provenance hash mismatch: package.rpm");
});

test("rejects duplicate checksum and provenance file paths", async () => {
  const checksumFixture = makeFixture();
  const checksumLine = checksumFixture.files.get(
    path.join(checksumFixture.directory, "checksums.sha256"),
  );
  checksumFixture.files.set(
    path.join(checksumFixture.directory, "checksums.sha256"),
    checksumLine + checksumLine,
  );
  await expect(
    verifyProvenance(checksumFixture.directory, {
      readFile: checksumFixture.readFile,
      stat: checksumFixture.stat,
      realpath: checksumFixture.realpath,
    }),
  ).rejects.toThrow("duplicate checksum path: package.rpm");

  const provenanceFixture = makeFixture();
  const provenance = JSON.parse(
    provenanceFixture.files.get(path.join(provenanceFixture.directory, "provenance.json")),
  );
  provenance.files.push(provenance.files[0]);
  provenanceFixture.files.set(
    path.join(provenanceFixture.directory, "provenance.json"),
    JSON.stringify(provenance),
  );
  await expect(
    verifyProvenance(provenanceFixture.directory, {
      readFile: provenanceFixture.readFile,
      stat: provenanceFixture.stat,
      realpath: provenanceFixture.realpath,
    }),
  ).rejects.toThrow("provenance contains duplicate file paths");
});

test("rejects a missing signature outside unsigned development mode", async () => {
  const fixture = makeFixture();
  fixture.files.delete(path.join(fixture.directory, "provenance.json.asc"));
  await expect(
    verifyProvenance(fixture.directory, {
      readFile: fixture.readFile,
      stat: fixture.stat,
      realpath: fixture.realpath,
      environment: { ALLOW_UNSIGNED_PROVENANCE: "1", PROVENANCE_MODE: "production" },
    }),
  ).rejects.toThrow("missing");
});

test("uses empty file lists and the default record label", async () => {
  const directory = path.resolve("/empty-provenance");
  const checksums = "";
  const files = new Map([
    [
      path.join(directory, "provenance.json"),
      JSON.stringify({ checksums_sha256: hash(checksums) }),
    ],
    [path.join(directory, "checksums.sha256"), checksums],
    [path.join(directory, "provenance.json.asc"), Buffer.from("signature")],
  ]);
  const readFile = async (file, encoding) => {
    if (!files.has(file)) throw new Error("missing");
    const value = files.get(file);
    return encoding === "utf8" ? value.toString() : Buffer.from(value);
  };
  const stat = async (file) => {
    if (!files.has(file)) throw new Error("missing");
    return { size: files.get(file).length };
  };
  const realpath = async (file) => file;
  const log = jest.fn();
  await verifyProvenance(directory, { readFile, stat, realpath, run: jest.fn(), log });
  expect(log).toHaveBeenCalledWith("Verified provenance for record");
});
