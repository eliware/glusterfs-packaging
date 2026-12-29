import { createHash } from "node:crypto";
import path from "node:path";
import { expect, test } from "@jest/globals";
import finalizePublication from "../src/conductor/finalize-publication.mjs";

export default function registerVerifierCases() {
  const hash = (value) => createHash("sha256").update(value).digest("hex");
  const validVerifier = (options = {}) => {
    const publicationRoot = "/temporary/repo";
    const file = path.join(publicationRoot, "metadata/packages.json");
    const catalogFile = path.join(publicationRoot, "metadata/catalog.json");
    const indexFile = path.join(publicationRoot, "metadata/repository-index.json");
    const manifestFile = path.join(publicationRoot, "metadata/release-manifest.json");
    const files = new Map([
      [catalogFile, Buffer.from("catalog")],
      [file, Buffer.from("package")],
      [path.join(publicationRoot, "metadata/repository-index.json"), Buffer.from("index")],
      [path.join(publicationRoot, "metadata/release-manifest.json"), Buffer.from("manifest")],
    ]);
    const index = {
      directories: {
        "/": {
          entries: [{ type: "directory", href: "/metadata/" }],
        },
        "/metadata": {
          entries: [
            {
              type: "file",
              href: "/metadata/catalog.json",
              size: 7,
              sha256: hash("catalog"),
            },
            {
              type: "file",
              href: "/metadata/packages.json",
              size: 7,
              sha256: hash("package"),
            },
          ],
        },
      },
    };
    const indexText = JSON.stringify(index);
    const manifest = {
      generation: "generation-1",
      catalog_sha256: hash("catalog"),
      repository_index_sha256: hash(indexText),
      artifacts: [
        { path: "/metadata/catalog.json", size: 7, sha256: hash("catalog") },
        { path: "/metadata/packages.json", size: 7, sha256: hash("package") },
      ],
    };
    const signal = options.signal || new AbortController().signal;
    return {
      publicationRoot,
      generation: options.generation ?? "generation-1",
      processEnv: {},
      generateIndex: async () => {
        files.set(indexFile, Buffer.from(options.indexText ?? indexText));
        options.onGenerate?.();
      },
      writeManifest: async () => {
        files.set(manifestFile, Buffer.from(JSON.stringify(options.manifest ?? manifest)));
        options.onWrite?.();
      },
      executeInteractive: async () => {},
      readDir: async (directory) => {
        const entries = new Map();
        for (const target of files.keys()) {
          if (!target.startsWith(`${directory}${path.sep}`)) continue;
          const name = target.slice(directory.length + 1).split(path.sep)[0];
          const fullPath = path.join(directory, name);
          entries.set(name, {
            name,
            isDirectory: () =>
              [...files.keys()].some((candidate) => candidate.startsWith(`${fullPath}${path.sep}`)),
            isFile: () => files.has(fullPath),
          });
        }
        return [...entries.values()];
      },
      read: async (target, encoding) => {
        const value = files.get(target);
        if (!value) throw new Error(`missing ${target}`);
        return encoding ? value.toString(encoding) : Buffer.from(value);
      },
      inspect: async (target) => {
        const value = files.get(target);
        return {
          size: value?.length ?? 0,
          isFile: () => Boolean(value) && options.nonFile !== target,
          isDirectory: () =>
            target === publicationRoot ||
            [...files.keys()].some((candidate) => candidate.startsWith(`${target}${path.sep}`)),
          isSymbolicLink: () => options.symbolicLink === target,
        };
      },
      remove: async () => {},
      signal,
      log: () => {},
      index,
      manifest,
      files,
      file,
      catalogFile,
      indexFile,
      manifestFile,
    };
  };

  test.each([
    ["missing root", { publicationRoot: "" }, /requires a root/],
    ["missing generation", { generation: "" }, /requires a root/],
  ])("rejects an incomplete finalization request: %s", async (_name, options, pattern) => {
    const input = validVerifier(options);
    Object.assign(input, options);
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });

  test.each([
    ["before index generation", "initial"],
    ["after index generation", "index"],
    ["after manifest signing", "manifest"],
  ])("stops finalization when cancellation occurs %s", async (_name, stage) => {
    const signal = { aborted: false, reason: undefined };
    const input = validVerifier({ signal });
    if (stage === "initial") signal.aborted = true;
    if (stage === "index") input.generateIndex = async () => (signal.aborted = true);
    if (stage === "manifest") input.writeManifest = async () => (signal.aborted = true);
    await expect(finalizePublication(input)).rejects.toThrow("cancelled");
  });

  test.each([
    ["generation", { manifest: { generation: "other" } }, /generation changed/],
    ["catalog hash", { manifest: { catalog_sha256: "wrong" } }, /catalog hash/],
    ["index hash", { manifest: { repository_index_sha256: "wrong" } }, /index hash/],
  ])("rejects a changed final %s", async (_name, options, pattern) => {
    const input = validVerifier();
    input.writeManifest = async () => {
      input.files.set(
        input.manifestFile,
        Buffer.from(
          JSON.stringify({
            ...input.manifest,
            ...options.manifest,
          }),
        ),
      );
    };
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });

  test("rejects a manifest artifact that differs from the indexed file", async () => {
    const input = validVerifier({
      manifest: {
        ...validVerifier().manifest,
        artifacts: [
          { path: "/metadata/catalog.json", size: 7, sha256: hash("catalog") },
          { path: "/metadata/packages.json", size: 7, sha256: hash("wrong") },
        ],
      },
    });
    await expect(finalizePublication(input)).rejects.toThrow(
      "release manifest artifact does not match the final file",
    );
  });

  test.each([
    ["missing directories", { directories: undefined }],
    ["missing entries", { directories: { "/metadata": {} } }],
  ])("rejects an index that omits publication files: %s", async (_name, index) => {
    const input = validVerifier({ indexText: JSON.stringify(index) });
    input.writeManifest = async () => {
      const text = await input.read(input.indexFile, "utf8");
      input.files.set(
        input.manifestFile,
        Buffer.from(
          JSON.stringify({ ...input.manifest, artifacts: [], repository_index_sha256: hash(text) }),
        ),
      );
    };
    await expect(finalizePublication(input)).rejects.toThrow(
      "repository index does not cover every publication file",
    );
  });

  test.each([
    ["missing artifact list", { artifacts: undefined }, /artifact list is invalid/],
    ["non-array artifact list", { artifacts: "bad" }, /artifact list is invalid/],
    ["duplicate artifact paths", { duplicate: true }, /artifact list is invalid/],
    ["wrong count", { artifacts: [] }, /does not match/],
  ])("rejects a malformed manifest artifact list: %s", async (_name, change, pattern) => {
    const input = validVerifier();
    input.writeManifest = async () => {
      const artifacts = change.duplicate
        ? [input.manifest.artifacts[0], input.manifest.artifacts[0]]
        : change.artifacts;
      input.files.set(
        input.manifestFile,
        Buffer.from(JSON.stringify({ ...input.manifest, artifacts })),
      );
    };
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });

  test.each([
    ["malformed encoding", "%GG", /path is invalid/],
    ["empty path", "", /escapes the publication root/],
    ["parent path", "/../outside", /escapes the publication root/],
    ["parent directory path", "/..", /escapes the publication root/],
  ])("rejects an unsafe indexed path: %s", async (_name, href, pattern) => {
    const input = validVerifier();
    const index = {
      directories: {
        "/metadata": {
          entries: [{ type: "file", href, size: 7, sha256: hash("package") }],
        },
      },
    };
    input.generateIndex = async () => {
      input.files.set(input.indexFile, Buffer.from(JSON.stringify(index)));
    };
    input.writeManifest = async () => {
      const text = await input.read(input.indexFile, "utf8");
      input.files.set(
        input.manifestFile,
        Buffer.from(
          JSON.stringify({
            ...input.manifest,
            repository_index_sha256: hash(text),
            artifacts: [{ ...input.manifest.artifacts[0], path: href }],
          }),
        ),
      );
    };
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });

  test.each([
    ["non-file", { nonFile: true }, /not a regular file/],
    ["symbolic link", { symbolicLink: true }, /symbolic link/],
  ])("rejects an indexed %s", async (_name, condition, pattern) => {
    const input = validVerifier();
    const inspect = input.inspect;
    input.inspect = async (target) =>
      target === input.file
        ? {
            size: 7,
            isDirectory: () => false,
            isFile: () => !condition.nonFile,
            isSymbolicLink: () => Boolean(condition.symbolicLink),
          }
        : inspect(target);
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });

  test.each([
    ["missing manifest record", { artifacts: [] }, /does not match/],
    ["wrong index size", { size: 8 }, /repository index artifact/],
    ["wrong index hash", { sha256: "wrong" }, /repository index artifact/],
  ])("rejects a changed indexed file record: %s", async (_name, change, pattern) => {
    const input = validVerifier();
    input.generateIndex = async () => {
      const index = {
        directories: {
          "/metadata": {
            entries: [
              {
                type: "file",
                href: "/metadata/packages.json",
                size: change.size ?? 7,
                sha256: change.sha256 ?? hash("package"),
              },
            ],
          },
        },
      };
      input.files.set(input.indexFile, Buffer.from(JSON.stringify(index)));
    };
    input.writeManifest = async () => {
      const text = await input.read(input.indexFile, "utf8");
      const artifacts = change.artifacts ?? [
        { ...input.manifest.artifacts[0], repository_index_sha256: undefined },
      ];
      input.files.set(
        input.manifestFile,
        Buffer.from(
          JSON.stringify({
            ...input.manifest,
            repository_index_sha256: hash(text),
            artifacts,
          }),
        ),
      );
    };
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });

  test.each([
    ["wrong manifest size", { size: 8 }, /manifest artifact/],
    ["wrong manifest hash", { sha256: "wrong" }, /manifest artifact/],
  ])("rejects a changed manifest artifact: %s", async (_name, change, pattern) => {
    const input = validVerifier();
    input.writeManifest = async () => {
      const text = await input.read(input.indexFile, "utf8");
      input.files.set(
        input.manifestFile,
        Buffer.from(
          JSON.stringify({
            ...input.manifest,
            repository_index_sha256: hash(text),
            artifacts: [{ ...input.manifest.artifacts[0], ...change }],
          }),
        ),
      );
    };
    await expect(finalizePublication(input)).rejects.toThrow(pattern);
  });
}
