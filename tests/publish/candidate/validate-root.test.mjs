import { test, expect, jest } from "@jest/globals";
import validate from "../../../src/publish/candidate/validate-root.mjs";
const entry = (name) => ({ name, isSymbolicLink: () => false });
test("requires an empty tree or a matching RPM generation", async () => {
  const list = jest
    .fn()
    .mockResolvedValueOnce([entry(".git"), entry("metadata")])
    .mockResolvedValueOnce(["publication.lock"]);
  await validate("/repo", { list });
  await expect(validate("/repo", { list: async () => [entry("other")] })).rejects.toThrow(
    "Unexpected",
  );
  const record = {
    schema: 1,
    generation: "123",
    active_generation: "123",
    packages: [
      {
        distribution: "epel10",
        rpm_repo: "/el10/x86_64/stable/",
        source: { commit: "a".repeat(40) },
        package: { format: "rpm" },
      },
    ],
    directories: { "/": {} },
  };
  const services = {
    list: async () => [entry("el10")],
    read: async () => record,
    inspect: async () => ({ isFile: () => true }),
    resolve: jest.fn(),
  };
  await validate("/repo", services);
  expect(services.resolve).toHaveBeenCalledTimes(1);
  for (const change of [
    { active_generation: "456" },
    { images: [] },
    { packages: [] },
    { schema: 2 },
  ])
    await expect(
      validate("/repo", { ...services, read: async () => ({ ...record, ...change }) }),
    ).rejects.toThrow();
});
