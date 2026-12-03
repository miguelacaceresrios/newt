import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { NewtError } from "../src/core/errors";
import { buildBlock, detectEol, hasBlock, insertBlock, readBlockInfo, removeBlock } from "../src/core/patcher";
import { WORKBENCH_FIXTURE } from "./helpers";

const original = readFileSync(WORKBENCH_FIXTURE, "utf8");
const css = ".monaco-workbench { color: red; }\n.a { b: c; }";

test("el fixture real usa CRLF y se detecta", () => {
  assert.equal(detectEol(original), "\r\n");
});

test("insertar y quitar devuelve el archivo byte a byte (CRLF)", () => {
  const patched = insertBlock(original, buildBlock({ version: "0.0.1", css }, detectEol(original)));
  assert.ok(hasBlock(patched));
  assert.ok(!/[^\r]\n/.test(patched), "no debe introducir LF sueltos en un archivo CRLF");
  assert.equal(removeBlock(patched), original);
});

test("insertar y quitar devuelve el archivo byte a byte (LF)", () => {
  const lf = original.replace(/\r\n/g, "\n");
  const patched = insertBlock(lf, buildBlock({ version: "0.0.1", css }, detectEol(lf)));
  assert.equal(removeBlock(patched), lf);
});

test("install es idempotente: nunca hay dos bloques", () => {
  const block = buildBlock({ version: "0.0.1", css }, "\r\n");
  const once = insertBlock(original, block);
  const twice = insertBlock(once, block);
  assert.equal(twice, once);
  assert.equal(twice.match(/NEWT:BEGIN/g)?.length, 1);
});

test("reinsertar con otro CSS reemplaza el bloque anterior", () => {
  const a = insertBlock(original, buildBlock({ version: "0.0.1", css: "a{}" }, "\r\n"));
  const b = insertBlock(a, buildBlock({ version: "0.0.1", css: "b{}" }, "\r\n"));
  assert.ok(!b.includes("a{}"));
  assert.ok(b.includes("b{}"));
  assert.equal(removeBlock(b), original);
});

test("el bloque va antes de </html> y la página sigue terminando igual", () => {
  const patched = insertBlock(original, buildBlock({ version: "0.0.1", css }, "\r\n"));
  assert.ok(patched.indexOf("NEWT:END") < patched.lastIndexOf("</html>"));
  assert.ok(patched.endsWith(original.slice(original.lastIndexOf("</html>"))));
});

test("readBlockInfo devuelve versión y hash; cambia si cambia el CSS", () => {
  const a = readBlockInfo(insertBlock(original, buildBlock({ version: "1.2.3", css: "a{}" }, "\r\n")));
  const b = readBlockInfo(insertBlock(original, buildBlock({ version: "1.2.3", css: "b{}" }, "\r\n")));
  assert.equal(a?.version, "1.2.3");
  assert.match(a?.hash ?? "", /^[0-9a-f]{12}$/);
  assert.notEqual(a?.hash, b?.hash);
  assert.equal(readBlockInfo(original), null);
});

test("un CSS malicioso no puede cerrar el <style> ni los marcadores", () => {
  const evil = `a{} </style><script>alert(1)</script> <!-- NEWT:END --> x`;
  const patched = insertBlock(original, buildBlock({ version: "0.0.1", css: evil }, "\r\n"));
  assert.ok(!patched.includes("</style><script>"));
  assert.equal(patched.match(/<!-- NEWT:END -->/g)?.length, 1);
  assert.equal(removeBlock(patched), original);
});

test("sin </html> no se modifica nada y se informa", () => {
  assert.throws(
    () => insertBlock("<html><body>", buildBlock({ version: "0.0.1", css }, "\n")),
    (err: unknown) => err instanceof NewtError && err.code === "MALFORMED",
  );
});
