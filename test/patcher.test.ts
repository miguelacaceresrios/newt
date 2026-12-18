import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { NewtError } from "../src/core/errors";
import {
  buildBlock,
  detectEol,
  hasBlock,
  insertBlock,
  LOADER_FORMAT,
  LOADER_HASH,
  readBlockInfo,
  removeBlock,
} from "../src/core/patcher";
import { WORKBENCH_FIXTURE } from "./helpers";

const original = readFileSync(WORKBENCH_FIXTURE, "utf8");

test("el fixture real usa CRLF y se detecta", () => {
  assert.equal(detectEol(original), "\r\n");
});

test("insertar y quitar devuelve el archivo byte a byte (CRLF)", () => {
  const patched = insertBlock(original, buildBlock(detectEol(original)));
  assert.ok(hasBlock(patched));
  assert.ok(!/[^\r]\n/.test(patched), "no debe introducir LF sueltos en un archivo CRLF");
  assert.equal(removeBlock(patched), original);
});

test("insertar y quitar devuelve el archivo byte a byte (LF)", () => {
  const lf = original.replace(/\r\n/g, "\n");
  const patched = insertBlock(lf, buildBlock(detectEol(lf)));
  assert.equal(removeBlock(patched), lf);
});

test("install es idempotente: nunca hay dos bloques", () => {
  const once = insertBlock(original, buildBlock("\r\n"));
  const twice = insertBlock(once, buildBlock("\r\n"));
  assert.equal(twice, once);
  assert.equal(twice.match(/NEWT:BEGIN/g)?.length, 1);
});

test("el cargador es fijo: solo enlaza newt-skins.css y newt-runtime.js, sin CSS inline", () => {
  const block = buildBlock("\n");
  assert.match(block, /<link rel="stylesheet" id="newt-skins-link" href="\.\/newt-skins\.css">/);
  assert.match(block, /<script src="\.\/newt-runtime\.js"><\/script>/);
  assert.ok(!block.includes("<style"));
  assert.equal(buildBlock("\n"), block);
});

test("un bloque antiguo con CSS inline se reemplaza por el cargador", () => {
  const old = original.replace("</html>", "<!-- NEWT:BEGIN v=0.0.2 h=aaaaaaaaaaaa -->\r\n<style id=\"newt-skins\">a{}</style>\r\n<!-- NEWT:END -->\r\n</html>");
  const next = insertBlock(old, buildBlock("\r\n"));
  assert.ok(!next.includes("<style"));
  assert.equal(readBlockInfo(next)?.hash, LOADER_HASH);
  assert.equal(removeBlock(next), original);
});

test("el bloque va antes de </html> y la página sigue terminando igual", () => {
  const patched = insertBlock(original, buildBlock("\r\n"));
  assert.ok(patched.indexOf("NEWT:END") < patched.lastIndexOf("</html>"));
  assert.ok(patched.endsWith(original.slice(original.lastIndexOf("</html>"))));
});

test("readBlockInfo devuelve formato y hash del cargador", () => {
  const info = readBlockInfo(insertBlock(original, buildBlock("\r\n")));
  assert.equal(info?.version, LOADER_FORMAT);
  assert.equal(info?.hash, LOADER_HASH);
  assert.match(LOADER_HASH, /^[0-9a-f]{12}$/);
  assert.equal(readBlockInfo(original), null);
});

test("sin </html> no se modifica nada y se informa", () => {
  assert.throws(
    () => insertBlock("<html><body>", buildBlock("\n")),
    (err: unknown) => err instanceof NewtError && err.code === "MALFORMED",
  );
});
