import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { compose } from "../src/skins/compose";
import { loadSkins } from "../src/skins/registry";
import { readOnlyPackage } from "../src/core/errors";
import { cssVarName, normalizeImagePath, resolveSettings, rotationMinutes, skinOrder } from "../src/skins/settings";
import { validateManifest, type Skin, type SkinManifest } from "../src/skins/types";

const ROOT = path.resolve(__dirname, "..");

function skin(id: string, extra: Partial<SkinManifest> = {}): Skin {
  return {
    dir: path.join(ROOT, "virtual", id),
    manifest: { id, name: id, version: "1.0.0", description: "", css: ["s.css"], js: [], settings: [], conflicts: [], ...extra },
  };
}
const fakeRead = async (p: string) => `/* ${path.basename(path.dirname(p))} */`;

test("las skins incluidas en el repo son válidas", async () => {
  const reg = await loadSkins(path.join(ROOT, "skins"));
  assert.deepEqual(reg.problems, []);
  assert.deepEqual([...reg.skins.keys()].sort(), ["motion", "scrollbar", "tabs", "test", "translucent", "wallpaper"]);
});

test("los settings que declara wallpaper tienen validador y están en package.json", async () => {
  const reg = await loadSkins(path.join(ROOT, "skins"));
  const declared = reg.skins.get("wallpaper")!.manifest.settings;
  const resolved = await resolveSettings({ "newt.wallpaper.image": abs, "newt.wallpaper.imageLight": abs }, env(true));
  // Settings que no se convierten en variable CSS: eligen la imagen (images + rotateMinutes).
  const noVar = new Set(["newt.wallpaper.images", "newt.wallpaper.rotateMinutes", "newt.wallpaper.style"]);
  const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as {
    contributes: { configuration: { properties: Record<string, { scope?: string }> } };
  };
  for (const key of declared) {
    if (!noVar.has(key)) assert.ok(resolved.values.has(key), `${key} no tiene validador en settings.ts`);
    assert.equal(pkg.contributes.configuration.properties[key]?.scope, "application", `${key} debe ser scope application`);
  }
});

test("settings: posición y desenfoque validados", async () => {
  const ok = await resolveSettings({ "newt.wallpaper.position": "top", "newt.wallpaper.blur": 6.4 }, env(true));
  assert.equal(ok.values.get("newt.wallpaper.position"), "top");
  assert.equal(ok.values.get("newt.wallpaper.blur"), "6px");
  const bad = await resolveSettings({ "newt.wallpaper.position": "50% 50%; }", "newt.wallpaper.blur": 999 }, env(true));
  assert.equal(bad.values.get("newt.wallpaper.position"), "center");
  assert.equal(bad.values.get("newt.wallpaper.blur"), "40px");
  assert.equal(bad.warnings.length, 1);
});

test("settings: imagen muy pesada se aplica pero avisa", async () => {
  const big = { homeDir: "/", stat: async () => ({ size: 20 * 1024 * 1024, mtimeMs: 1 }) };
  const r = await resolveSettings({ "newt.wallpaper.image": abs }, big);
  assert.equal(r.assets.length, 1);
  assert.match(r.warnings[0]?.message ?? "", /20\.0 MB/);
});

test("validateManifest rechaza ids y campos inválidos con mensajes claros", () => {
  const bad = validateManifest({ id: "Mal_Id", name: "", version: "1", css: "x" }, "Mal_Id");
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.match(bad.error, /kebab-case/);
    assert.match(bad.error, /"name"/);
    assert.match(bad.error, /semver/);
    assert.match(bad.error, /"css"/);
  }
  const mismatch = validateManifest({ id: "a", name: "A", version: "1.0.0" }, "b");
  assert.equal(mismatch.ok, false);
});

test("compose respeta el orden, ignora desconocidas y duplicadas", async () => {
  const skins = new Map([["a", skin("a")], ["b", skin("b")]]);
  const r = await compose({ order: ["b", "x", "a", "b"], skins, values: new Map(), readFile: fakeRead });
  assert.deepEqual(r.active, ["b", "a"]);
  assert.ok(r.css.indexOf("newt:skin=b") < r.css.indexOf("newt:skin=a"));
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0]!, /"x" no existe/);
});

test("compose: conflictos se resuelven manteniendo la primera, con aviso", async () => {
  const skins = new Map([["a", skin("a", { conflicts: ["b"] })], ["b", skin("b")]]);
  const r = await compose({ order: ["a", "b"], skins, values: new Map(), readFile: fakeRead });
  assert.deepEqual(r.active, ["a"]);
  assert.match(r.warnings[0]!, /incompatible/);
});

test("compose: solo expone variables de settings de skins activas", async () => {
  const skins = new Map([["w", skin("w", { settings: ["newt.wallpaper.opacity"] })], ["o", skin("o")]]);
  const values = new Map([["newt.wallpaper.opacity", "0.3"], ["newt.otro", "1"]]);
  const r = await compose({ order: ["w"], skins, values, readFile: fakeRead });
  assert.match(r.css, /:root \{\n {2}--newt-wallpaper-opacity: 0\.3;\n\}/);
  assert.ok(!r.css.includes("--newt-otro"));
});

test("compose: rutas CSS fuera de la carpeta y JS se ignoran con aviso", async () => {
  const skins = new Map([["a", skin("a", { css: ["../../etc/passwd"], js: ["x.js"] })]]);
  const r = await compose({ order: ["a"], skins, values: new Map(), readFile: fakeRead });
  assert.ok(!r.css.includes("etc"));
  assert.equal(r.warnings.length, 2);
});

const env = (exists: boolean) => ({
  homeDir: path.join(path.sep, "home", "u"),
  stat: async () => (exists ? { size: 10, mtimeMs: 1 } : null),
});
const abs = path.resolve(path.sep, "img", "fondo.png");

test("settings: valores inválidos vuelven al default con aviso", async () => {
  const r = await resolveSettings({ "newt.wallpaper.opacity": "mucho", "newt.wallpaper.size": "cover; } body{" }, env(true));
  assert.equal(r.values.get("newt.wallpaper.opacity"), "0.12");
  assert.equal(r.values.get("newt.wallpaper.size"), "cover");
  assert.equal(r.warnings.length, 2);
});

test("settings: opacidad fuera de rango se acota", async () => {
  assert.equal((await resolveSettings({ "newt.wallpaper.opacity": 7 }, env(true))).values.get("newt.wallpaper.opacity"), "1");
  assert.equal((await resolveSettings({ "newt.wallpaper.opacity": -1 }, env(true))).values.get("newt.wallpaper.opacity"), "0");
});

test("settings: imagen válida se convierte en asset y url relativa", async () => {
  const r = await resolveSettings({ "newt.wallpaper.image": abs }, env(true));
  assert.equal(r.assets.length, 1);
  assert.match(r.assets[0]!.name, /^newt-asset-wallpaper-[0-9a-f]{10}\.png$/);
  assert.equal(r.values.get("newt.wallpaper.image"), `url("./${r.assets[0]!.name}")`);
  assert.equal(r.warnings.length, 0);
});

test("settings: imagen inexistente, relativa o con formato raro → aviso, sin asset", async () => {
  for (const [image, re] of [
    [abs, /No se encontró/],
    ["fondo.png", /absoluta/],
    [path.resolve(path.sep, "a", "doc.pdf"), /no soportado/],
  ] as const) {
    const r = await resolveSettings({ "newt.wallpaper.image": image }, env(image !== abs));
    assert.equal(r.assets.length, 0);
    assert.match(r.warnings[0]?.message ?? "", re);
  }
});

test("normalizeImagePath quita comillas y expande ~ y ${userHome}", () => {
  const home = path.join(path.sep, "home", "u");
  assert.equal(normalizeImagePath('"C:\\fotos\\a.png"', home), "C:\\fotos\\a.png");
  assert.equal(normalizeImagePath("~/a.png", home), path.join(home, "a.png"));
  assert.equal(normalizeImagePath("${userHome}/a.png", home), `${home}/a.png`);
});

test("settings: área del wallpaper (0 = ventana, 1 = editor), con aviso si es inválida", async () => {
  assert.equal((await resolveSettings({}, env(true))).values.get("newt.wallpaper.area"), "0");
  assert.equal((await resolveSettings({ "newt.wallpaper.area": "editor" }, env(true))).values.get("newt.wallpaper.area"), "1");
  const bad = await resolveSettings({ "newt.wallpaper.area": "todo; }" }, env(true));
  assert.equal(bad.values.get("newt.wallpaper.area"), "0");
  assert.equal(bad.warnings.length, 1);
});

test("settings: imagen para tema claro con su propio asset", async () => {
  const r = await resolveSettings({ "newt.wallpaper.image": abs, "newt.wallpaper.imageLight": abs }, env(true));
  assert.match(r.values.get("newt.wallpaper.imageLight") ?? "", /^url\("\.\/newt-asset-wallpaper-light-[0-9a-f]{10}\.png"\)$/);
  assert.equal(r.assets.length, 2);
});

test("settings: la rotación elige la imagen según la hora y sustituye a image", async () => {
  const list = ["/a.png", "/b.png", "/c.png"].map((p) => path.resolve(p));
  const at = (min: number) =>
    resolveSettings({ "newt.wallpaper.image": abs, "newt.wallpaper.images": list, "newt.wallpaper.rotateMinutes": 60 }, { ...env(true), now: min * 60_000 });
  const first = await at(0);
  const second = await at(61);
  assert.equal(first.assets.length, 1);
  assert.equal(first.assets[0]?.source, list[0]);
  assert.equal(second.assets[0]?.source, list[1]);
  assert.equal(second.assets[0]?.setting, "newt.wallpaper.image");
  assert.equal(rotationMinutes({ "newt.wallpaper.images": list, "newt.wallpaper.rotateMinutes": 60 }), 60);
  assert.equal(rotationMinutes({ "newt.wallpaper.images": [list[0]], "newt.wallpaper.rotateMinutes": 60 }), 0);
});

test("Snap y Flatpak se reconocen como instalaciones de solo lectura", () => {
  assert.equal(readOnlyPackage("/snap/code/123/usr/share/code/resources/app/out/x"), "Snap");
  assert.equal(readOnlyPackage("/app/extra/vscode/resources/app/out/x"), "Flatpak");
  assert.equal(readOnlyPackage("C:\\Users\\x\\AppData\\Local\\Programs\\Microsoft VS Code\\x"), null);
});

test("cssVarName pasa camelCase a kebab-case (lo que usa el CSS de las skins)", () => {
  assert.equal(cssVarName("newt.wallpaper.opacity"), "--newt-wallpaper-opacity");
  assert.equal(cssVarName("newt.wallpaper.imageLight"), "--newt-wallpaper-image-light");
});

test("cada variable --newt-* que usa una skin la puede generar algún setting que declara", async () => {
  const { skins } = await loadSkins(path.join(ROOT, "skins"));
  for (const { manifest, dir } of skins.values()) {
    const css = manifest.css.map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");
    const produced = new Set(manifest.settings.map(cssVarName));
    // Variables internas que la propia skin define (p. ej. --newt-glass en translucent).
    for (const [, name] of css.matchAll(/(--newt-[a-z-]+)\s*:/g)) produced.add(name!);
    for (const [, name] of css.matchAll(/var\((--newt-[a-z-]+)/g)) {
      assert.ok(produced.has(name!), `${manifest.id}: ${name} no lo genera ningún setting declarado`);
    }
  }
});

test("skinOrder: translucent se añade tras wallpaper salvo con style = overlay", () => {
  const t = { "newt.wallpaper.style": "translucent" };
  assert.deepEqual(skinOrder(["wallpaper", "tabs"], t), ["wallpaper", "tabs", "translucent"]);
  assert.deepEqual(skinOrder(["wallpaper"], { "newt.wallpaper.style": "overlay" }), ["wallpaper"]);
  assert.deepEqual(skinOrder(["wallpaper"], {}), ["wallpaper", "translucent"], "translúcido es el default");
  assert.deepEqual(skinOrder(["tabs"], t), ["tabs"], "sin wallpaper no hay nada que ver a través");
  assert.deepEqual(skinOrder(["translucent", "tabs"], {}), ["tabs"], "no se activa a mano");
});

test("settings: newt.wallpaper.style inválido avisa", async () => {
  const r = await resolveSettings({ "newt.wallpaper.style": "glass" }, env(false));
  assert.ok(r.warnings.some((w) => w.setting === "newt.wallpaper.style"));
});
