// Prueba de extremo a extremo de newt-core sobre una instalación falsa con archivos reales.
// Cubre la regla 3: uninstall deja workbench.html y product.json byte a byte como estaban.

import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { backupPaths } from "../src/core/backup";
import { checksumOf, readChecksum } from "../src/core/integrity";
import { applyPatch, inspect, removePatch } from "../src/core/installer";
import { resolvePaths, type InstallPaths } from "../src/core/workbench";
import { fakeInstall, WORKBENCH_KEY, type FakeInstall } from "./helpers";

let install: FakeInstall;
let paths: InstallPaths;
let originalHtml: Buffer;
let originalProduct: Buffer;

beforeEach(async () => {
  install = await fakeInstall();
  paths = await resolvePaths(install.appRoot);
  originalHtml = await fs.readFile(install.workbenchHtml);
  originalProduct = await fs.readFile(install.productJson);
});
afterEach(() => install.cleanup());

const opts = (css: string) => ({ css, assets: [], fixChecksums: true, runtime: "/* runtime */" });
const skinsCss = () => fs.readFile(path.join(paths.workbenchDir, "newt-skins.css"), "utf8");

test("apply inyecta, crea backup limpio y corrige el checksum", async () => {
  const out = await applyPatch(paths, opts(".a{}"));
  assert.deepEqual(out, { changed: true, htmlChanged: true, cssChanged: true, backupCreated: true });

  const html = await fs.readFile(install.workbenchHtml, "utf8");
  assert.ok(html.includes("newt-skins.css"));
  assert.ok(!html.includes(".a{}"), "el CSS va en su propio archivo, no en workbench.html");
  assert.equal(await skinsCss(), ".a{}");
  assert.equal(await fs.readFile(path.join(paths.workbenchDir, "newt-runtime.js"), "utf8"), "/* runtime */");
  const product = await fs.readFile(install.productJson, "utf8");
  assert.equal(readChecksum(product, WORKBENCH_KEY), checksumOf(html));

  const b = backupPaths(paths);
  assert.deepEqual(await fs.readFile(b.workbench), originalHtml);
  assert.deepEqual(await fs.readFile(b.product), originalProduct);
  assert.equal((await inspect(paths)).checksum, "ok");
});

test("apply repetido no escribe nada", async () => {
  await applyPatch(paths, opts(".a{}"));
  const before = await fs.stat(install.workbenchHtml);
  const out = await applyPatch(paths, opts(".a{}"));
  assert.equal(out.changed, false);
  assert.equal((await fs.stat(install.workbenchHtml)).mtimeMs, before.mtimeMs);
});

test("uninstall restaura ambos archivos byte a byte y borra backups y assets", async () => {
  const img = path.join(install.appRoot, "fondo.png");
  await fs.writeFile(img, "png");
  await applyPatch(paths, { ...opts(".a{}"), assets: [{ source: img, name: "newt-asset-wallpaper-abc.png" }] });
  await applyPatch(paths, opts(".b{}")); // reaplicar con otra config antes de quitar
  await removePatch(paths, { deleteBackups: true });

  assert.deepEqual(await fs.readFile(install.workbenchHtml), originalHtml);
  assert.deepEqual(await fs.readFile(install.productJson), originalProduct);
  const left = (await fs.readdir(paths.workbenchDir)).sort();
  assert.deepEqual(left, ["workbench.html", "workbench.js"]);
  await assert.rejects(fs.access(backupPaths(paths).product));
});

test("cambiar de skin solo escribe el CSS: workbench.html y product.json no se tocan", async () => {
  await applyPatch(paths, opts(".a{}"));
  const html = await fs.readFile(install.workbenchHtml);
  const product = await fs.readFile(install.productJson);
  const out = await applyPatch(paths, opts(".b{}"));
  assert.deepEqual(out, { changed: true, htmlChanged: false, cssChanged: true, backupCreated: false });
  assert.deepEqual(await fs.readFile(install.workbenchHtml), html);
  assert.deepEqual(await fs.readFile(install.productJson), product);
  assert.equal(await skinsCss(), ".b{}");
});

test("pausa (CSS vacío) deja el cargador; sin cargador previo no toca nada (D-013)", async () => {
  const none = await applyPatch(paths, opts(""));
  assert.equal(none.changed, false);
  assert.deepEqual(await fs.readFile(install.workbenchHtml), originalHtml);
  assert.deepEqual((await fs.readdir(paths.workbenchDir)).sort(), ["workbench.html", "workbench.js"]);

  await applyPatch(paths, opts(".a{}"));
  const paused = await applyPatch(paths, opts(""));
  assert.deepEqual(paused, { changed: true, htmlChanged: false, cssChanged: true, backupCreated: false });
  assert.equal(await skinsCss(), "");
  assert.equal((await inspect(paths)).backup, "valid");
});

test("quitar conservando el backup restaura los archivos", async () => {
  await applyPatch(paths, opts(".a{}"));
  await removePatch(paths, { deleteBackups: false });
  assert.deepEqual(await fs.readFile(install.workbenchHtml), originalHtml);
  assert.deepEqual(await fs.readFile(install.productJson), originalProduct);
  assert.equal((await inspect(paths)).backup, "valid");
});

test("con fixChecksums=false no se toca product.json", async () => {
  await applyPatch(paths, { ...opts(".a{}"), fixChecksums: false });
  assert.deepEqual(await fs.readFile(install.productJson), originalProduct);
  assert.equal((await inspect(paths)).checksum, "mismatch");
});

test("assets: se copian, y al cambiar se borra el anterior", async () => {
  const img = path.join(install.appRoot, "fondo.png");
  await fs.writeFile(img, "png");
  await applyPatch(paths, { ...opts("a{}"), assets: [{ source: img, name: "newt-asset-wallpaper-one.png" }] });
  await applyPatch(paths, { ...opts("b{}"), assets: [{ source: img, name: "newt-asset-wallpaper-two.png" }] });
  const assets = (await fs.readdir(paths.workbenchDir)).filter((f) => f.startsWith("newt-asset-"));
  assert.deepEqual(assets, ["newt-asset-wallpaper-two.png"]);
});

test("tras un update de VSCode el backup viejo se descarta y se rehace", async () => {
  await applyPatch(paths, opts(".a{}"));
  // Simula el update: archivos nuevos (limpios) con otro commit.
  const product = originalProduct.toString("utf8").replace(/"commit": "[^"]+"/, '"commit": "nuevo"');
  await fs.writeFile(install.productJson, product);
  await fs.writeFile(install.workbenchHtml, originalHtml);
  assert.equal((await inspect(paths)).backup, "stale");

  const out = await applyPatch(paths, opts(".a{}"));
  assert.equal(out.backupCreated, true);
  assert.equal((await inspect(paths)).backup, "valid");
  await removePatch(paths, { deleteBackups: true });
  assert.equal(await fs.readFile(install.productJson, "utf8"), product);
});

test("un lock huérfano viejo no bloquea; uno reciente sí (BUSY)", async () => {
  const lock = path.join(paths.workbenchDir, "newt.lock");
  await fs.writeFile(lock, "999");
  const old = new Date(Date.now() - 60_000);
  await fs.utimes(lock, old, old);
  await applyPatch(paths, opts(".a{}"));

  await fs.writeFile(lock, "999");
  await assert.rejects(applyPatch(paths, opts(".b{}")), /Otra ventana/);
  await fs.rm(lock);
});

test("inspect detecta modificaciones de otras herramientas y archivos ajenos", async () => {
  const html = originalHtml.toString("utf8").replace("</html>", "<script src='x.js'></script></html>");
  await fs.writeFile(install.workbenchHtml, html);
  await fs.writeFile(path.join(paths.workbenchDir, "workbench-backup.html"), "x");
  const ins = await inspect(paths);
  assert.equal(ins.foreignChanges.length, 1);
  assert.deepEqual(ins.extraFiles, ["workbench-backup.html"]);
});

test("records: registro aislado por NEWT_RECORDS_FILE", async () => {
  const file = path.join(os.tmpdir(), `newt-records-${process.pid}.json`);
  process.env.NEWT_RECORDS_FILE = file;
  const { addRecord, listRecords, removeRecord } = await import("../src/core/records");
  await addRecord(install.appRoot);
  await addRecord(install.appRoot);
  await addRecord(path.join(os.tmpdir(), "no-existe-newt"));
  // la que no existe se poda al registrar la siguiente
  await addRecord(install.appRoot);
  assert.deepEqual(await listRecords(), [install.appRoot]);
  await removeRecord(install.appRoot);
  assert.deepEqual(await listRecords(), []);
  await fs.rm(file, { force: true });
  delete process.env.NEWT_RECORDS_FILE;
});
