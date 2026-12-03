// Descubre skins: carpeta skins/ embebida en la extensión (+ en F3, una carpeta de usuario).
// Valida cada skin.json contra types.ts; una skin inválida se reporta y se omite, no rompe el resto.

import { promises as fs } from "node:fs";
import * as path from "node:path";
import { validateManifest, type Skin } from "./types";

export interface Registry {
  skins: Map<string, Skin>;
  /** Mensajes legibles de skins omitidas. */
  problems: string[];
}

export async function loadSkins(rootDir: string): Promise<Registry> {
  const skins = new Map<string, Skin>();
  const problems: string[] = [];

  let entries: string[];
  try {
    entries = (await fs.readdir(rootDir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return { skins, problems: [`No se pudo leer la carpeta de skins: ${rootDir}`] };
  }

  for (const folder of entries.sort()) {
    const dir = path.join(rootDir, folder);
    let raw: unknown;
    try {
      raw = JSON.parse(await fs.readFile(path.join(dir, "skin.json"), "utf8"));
    } catch (err) {
      problems.push(`Skin "${folder}": skin.json ausente o con JSON inválido (${(err as Error).message})`);
      continue;
    }
    const result = validateManifest(raw, folder);
    if (!result.ok) {
      problems.push(`Skin "${folder}": ${result.error}`);
      continue;
    }
    skins.set(result.manifest.id, { manifest: result.manifest, dir });
  }
  return { skins, problems };
}
