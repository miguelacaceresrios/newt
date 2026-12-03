import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checksumOf, readChecksum, writeChecksum } from "../src/core/integrity";
import { PRODUCT_FIXTURE, WORKBENCH_FIXTURE, WORKBENCH_KEY } from "./helpers";

const product = readFileSync(PRODUCT_FIXTURE, "utf8");

test("checksumOf coincide con el que VSCode 1.145.3 guarda en product.json", () => {
  const expected = "fg2fsFbPwbrb4+QjdKJ8TqaQMi1NaRJFXy7NMSgF9GA";
  assert.equal(checksumOf(readFileSync(WORKBENCH_FIXTURE)), expected);
  assert.equal(checksumOf(readFileSync(WORKBENCH_FIXTURE, "utf8")), expected);
  assert.equal(readChecksum(product, WORKBENCH_KEY), expected);
});

test("writeChecksum cambia solo esa entrada", () => {
  const next = writeChecksum(product, WORKBENCH_KEY, "NUEVO");
  assert.ok(next);
  assert.equal(readChecksum(next, WORKBENCH_KEY), "NUEVO");
  assert.equal(next.length, product.length - readChecksum(product, WORKBENCH_KEY)!.length + "NUEVO".length);
  // Las demás entradas siguen igual
  const otherKey = "vs/code/electron-browser/workbench/workbench.js";
  assert.equal(readChecksum(next, otherKey), readChecksum(product, otherKey));
});

test("escribir el valor original deja el texto idéntico", () => {
  const original = readChecksum(product, WORKBENCH_KEY)!;
  const roundTrip = writeChecksum(writeChecksum(product, WORKBENCH_KEY, "X")!, WORKBENCH_KEY, original);
  assert.equal(roundTrip, product);
});

test("sin entrada de checksum (forks) devuelve null", () => {
  const fork = '{ "nameShort": "VSCodium" }';
  assert.equal(readChecksum(fork, WORKBENCH_KEY), null);
  assert.equal(writeChecksum(fork, WORKBENCH_KEY, "X"), null);
});
