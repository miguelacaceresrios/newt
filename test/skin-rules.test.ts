// Hace cumplir las reglas de docs/SKINS.md sobre TODAS las skins del repo, para que una
// skin nueva no pueda colar CSS frágil o que se filtre fuera del workbench.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { loadSkins } from "../src/skins/registry";

const SKINS_DIR = path.resolve(__dirname, "..", "skins");

/** Selectores de nivel de regla (sin comentarios, at-rules ni pasos de @keyframes). */
function selectors(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  for (const m of clean.matchAll(/([^{};]+)\{/g)) {
    const prelude = (m[1] ?? "").trim();
    if (!prelude || prelude.startsWith("@") || /^(from|to|\d+%)(\s*,\s*(from|to|\d+%))*$/.test(prelude)) continue;
    out.push(...prelude.split(",").map((s) => s.trim()));
  }
  return out;
}

async function allSkinCss(): Promise<{ id: string; file: string; css: string }[]> {
  const { skins } = await loadSkins(SKINS_DIR);
  return [...skins.values()].flatMap((s) =>
    s.manifest.css.map((rel) => ({ id: s.manifest.id, file: rel, css: readFileSync(path.join(s.dir, rel), "utf8") })),
  );
}

test("el extractor de selectores entiende keyframes, medias y comentarios", () => {
  const css = `/* a{} */ @media (x) { @keyframes k { from { a: b } 50% { c: d } to { e: f } } .monaco-workbench .x, .monaco-workbench .y { g: h } }`;
  assert.deepEqual(selectors(css), [".monaco-workbench .x", ".monaco-workbench .y"]);
});

test("todas las reglas empiezan por .monaco-workbench (o :root)", async () => {
  for (const { id, file, css } of await allSkinCss()) {
    for (const sel of selectors(css)) {
      assert.match(sel, /^(\.monaco-workbench\b|:root\b)/, `${id}/${file}: «${sel}» debe ir bajo .monaco-workbench`);
    }
  }
});

/** VSCode pinta el fondo de los paneles con estilo inline: solo se puede volver translúcido forzándolo. */
const IMPORTANT_OK = new Set(["translucent"]);

test("sin selectores frágiles ni !important sin justificar", async () => {
  for (const { id, file, css } of await allSkinCss()) {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!/:nth-(child|of-type)/.test(clean), `${id}/${file}: evita nth-child`);
    if (IMPORTANT_OK.has(id)) assert.match(css, /!important justificado/, `${id}/${file}: explica por qué usa !important`);
    else assert.ok(!/!important/.test(clean), `${id}/${file}: !important requiere justificación (docs/SKINS.md)`);
  }
});

test("las animaciones solo existen dentro de prefers-reduced-motion: no-preference", async () => {
  for (const { id, file, css } of await allSkinCss()) {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    if (!/\banimation\s*:|@keyframes/.test(clean)) continue;
    const guarded = clean.indexOf("@media (prefers-reduced-motion: no-preference)");
    assert.ok(guarded >= 0, `${id}/${file}: anima sin respetar prefers-reduced-motion`);
    const firstAnim = clean.search(/\banimation\s*:|@keyframes/);
    assert.ok(firstAnim > guarded, `${id}/${file}: hay animaciones fuera del bloque reduced-motion`);
  }
});

test("scrollbar: el borde general deja visible un slider de 8px (listas y paneles)", () => {
  const css = readFileSync(path.join(SKINS_DIR, "scrollbar", "style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const general = /\.monaco-workbench \.monaco-scrollable-element > \.scrollbar > \.slider \{[^}]*border:\s*(\d+)px/.exec(css);
  assert.ok(general, "no se encontró la regla general del slider");
  assert.ok(8 - 2 * Number(general[1]) >= 3, "el slider de 8px quedaría invisible");
});

test("las capas decorativas (::before/::after) no capturan eventos", async () => {
  for (const { id, file, css } of await allSkinCss()) {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of clean.matchAll(/([^{}]*::(?:before|after)[^{]*)\{([^}]*)\}/g)) {
      const body = m[2] ?? "";
      if (/display\s*:\s*none/.test(body)) continue;
      assert.match(body, /pointer-events\s*:\s*none/, `${id}/${file}: ${m[1]?.trim()} necesita pointer-events: none`);
    }
  }
});
