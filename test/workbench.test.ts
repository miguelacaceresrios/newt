import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { NewtError } from "../src/core/errors";
import { parseProductInfo, resolvePaths } from "../src/core/workbench";
import { fakeInstall, WORKBENCH_KEY } from "./helpers";

test("usa la clave declarada en product.json", async () => {
  const install = await fakeInstall();
  try {
    const paths = await resolvePaths(install.appRoot);
    assert.equal(paths.checksumKey, WORKBENCH_KEY);
    assert.equal(paths.workbenchHtml, install.workbenchHtml);
    assert.equal(paths.productJson, install.productJson);
  } finally {
    await install.cleanup();
  }
});

test("sin checksums (fork) sondea electron-sandbox", async () => {
  const install = await fakeInstall("electron-sandbox");
  try {
    await fs.writeFile(install.productJson, '{ "version": "1.95.0" }');
    const paths = await resolvePaths(install.appRoot);
    assert.equal(paths.checksumKey, "vs/code/electron-sandbox/workbench/workbench.html");
  } finally {
    await install.cleanup();
  }
});

test("si no hay workbench.html, error NOT_FOUND con la versión", async () => {
  const install = await fakeInstall();
  try {
    await fs.rm(path.join(install.appRoot, "out"), { recursive: true });
    await assert.rejects(
      resolvePaths(install.appRoot),
      (err: unknown) => err instanceof NewtError && err.code === "NOT_FOUND" && err.message.includes("1.145.3"),
    );
  } finally {
    await install.cleanup();
  }
});

test("parseProductInfo tolera JSON inválido", () => {
  assert.equal(parseProductInfo("{").version, "desconocida");
});
