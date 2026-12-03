// Compone las skins activas (newt.skins, en orden) en un único CSS.
// - Orden = orden de la config; la última gana en conflictos de CSS.
// - Cada bloque CSS va precedido de /* newt:skin=<id> */ para ubicarlo en DevTools.
// - Los settings que declaran las skins activas se exponen en :root como --newt-*.
// - Nada de lo que falle aquí rompe el resultado: se omite la parte y se avisa.

import * as path from "node:path";
import { cssVarName } from "./settings";
import type { Skin } from "./types";

export interface ComposeInput {
  order: readonly string[];
  skins: ReadonlyMap<string, Skin>;
  /** clave de setting → valor CSS ya validado (ver settings.ts). */
  values: ReadonlyMap<string, string>;
  readFile(p: string): Promise<string>;
}

export interface ComposeResult {
  css: string;
  /** ids realmente aplicados, en orden. */
  active: string[];
  warnings: string[];
}

export async function compose(input: ComposeInput): Promise<ComposeResult> {
  const warnings: string[] = [];
  const active: Skin[] = [];

  for (const id of input.order) {
    if (active.some((s) => s.manifest.id === id)) continue;
    const skin = input.skins.get(id);
    if (!skin) {
      warnings.push(`La skin "${id}" no existe; se ignora.`);
      continue;
    }
    const clash = active.find((s) => s.manifest.conflicts.includes(id) || skin.manifest.conflicts.includes(s.manifest.id));
    if (clash) {
      warnings.push(`"${id}" es incompatible con "${clash.manifest.id}"; se mantiene "${clash.manifest.id}".`);
      continue;
    }
    active.push(skin);
  }

  const parts: string[] = [];

  const varLines: string[] = [];
  const declared = new Set<string>();
  for (const skin of active) {
    for (const key of skin.manifest.settings) {
      const value = input.values.get(key);
      if (value === undefined || declared.has(key)) continue;
      declared.add(key);
      varLines.push(`  ${cssVarName(key)}: ${value};`);
    }
  }
  if (varLines.length > 0) parts.push(`:root {\n${varLines.join("\n")}\n}`);

  for (const skin of active) {
    const { id, js, css } = skin.manifest;
    if (js.length > 0) warnings.push(`La skin "${id}" incluye JS, que aún no está soportado; solo se aplica su CSS.`);
    const chunks: string[] = [];
    for (const rel of css) {
      const file = path.resolve(skin.dir, rel);
      if (!file.startsWith(skin.dir + path.sep)) {
        warnings.push(`La skin "${id}" referencia un CSS fuera de su carpeta (${rel}); se ignora.`);
        continue;
      }
      try {
        chunks.push((await input.readFile(file)).trim());
      } catch {
        warnings.push(`No se pudo leer ${rel} de la skin "${id}".`);
      }
    }
    parts.push(`/* newt:skin=${id} */\n${chunks.join("\n\n")}`);
  }

  return { css: parts.join("\n\n"), active: active.map((s) => s.manifest.id), warnings };
}
