import assert from "node:assert/strict";
import { test } from "node:test";
import type { Inspection } from "../src/core/installer";
import type { InstallPaths } from "../src/core/workbench";
import { buildReport, type DoctorInput } from "../src/ui/doctor";

const paths: InstallPaths = {
  appRoot: "/app",
  productJson: "/app/product.json",
  workbenchDir: "/app/out/vs/code/electron-browser/workbench",
  workbenchHtml: "/app/out/vs/code/electron-browser/workbench/workbench.html",
  checksumKey: "vs/code/electron-browser/workbench/workbench.html",
};

const healthy: Inspection = {
  product: { version: "1.145.3", commit: "dcd3ad6e368f", name: "Visual Studio Code" },
  block: { version: "2", hash: "abc123abc123" },
  cssHash: "abc123abc123",
  checksum: "ok",
  writable: true,
  backup: "valid",
  foreignChanges: [],
  extraFiles: [],
};

function input(overrides: Partial<DoctorInput> = {}): DoctorInput {
  return {
    newtVersion: "0.0.1",
    vscodeVersion: "1.145.3",
    appRoot: "/app",
    paths,
    pathsError: undefined,
    inspection: healthy,
    enabled: true,
    state: "active",
    desiredHash: "abc123abc123",
    config: { skins: ["wallpaper"], autoReinject: true, fixChecksums: true, showStatusBar: true, raw: {} },
    available: ["test", "wallpaper"],
    active: ["wallpaper"],
    problems: [],
    ...overrides,
  };
}

test("instalación sana: sin ❌ ni ⚠️", () => {
  const r = buildReport(input());
  assert.ok(!r.includes("❌"));
  assert.ok(!r.includes("⚠️"));
  assert.match(r, /Checksum de workbench.html correcto/);
});

test("sin permisos y checksum roto: dice qué hacer", () => {
  const r = buildReport(input({ inspection: { ...healthy, writable: false, checksum: "mismatch" } }));
  assert.match(r, /❌ La instalación NO es escribible/);
  assert.match(r, /modo usuario/);
  assert.match(r, /⚠️ Checksum .* corrupta/);
  assert.match(r, /Reaplicar skins/);
});

test("bloque desactualizado respecto a la config", () => {
  const r = buildReport(input({ desiredHash: "fff000fff000" }));
  assert.match(r, /no coincide con tu configuración/);
});

test("otras extensiones y archivos ajenos se reportan", () => {
  const r = buildReport(
    input({ inspection: { ...healthy, foreignChanges: ["hay <script> adicionales al de VSCode"], extraFiles: ["workbench-backup.html"] } }),
  );
  assert.match(r, /cambios de otra herramienta/);
  assert.match(r, /`workbench-backup.html`/);
});

test("si no se encuentra la instalación, lo dice sin romperse", () => {
  const r = buildReport(input({ paths: undefined, inspection: undefined, pathsError: "No se encontró workbench.html" }));
  assert.match(r, /❌ No se pudo localizar workbench.html: No se encontró/);
});
