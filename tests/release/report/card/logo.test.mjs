import { test, expect, jest } from "@jest/globals";
import readReleaseLogo from "../../../../src/release/report/card/logo.mjs";

test("reads the release logo and returns a data URL", async () => {
  const read = jest.fn(async () => Buffer.from("<svg />"));
  await expect(readReleaseLogo(read)).resolves.toBe(
    `data:image/svg+xml;base64,${Buffer.from("<svg />").toString("base64")}`,
  );
  expect(read).toHaveBeenCalledWith(expect.any(URL));
  expect(read.mock.calls[0][0].pathname).toContain("/assets/eliware-brand.svg");
});
