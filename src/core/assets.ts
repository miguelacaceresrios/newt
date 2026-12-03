// Archivos auxiliares que Newt copia junto a workbench.html (p. ej. la imagen del wallpaper).
// Todos se llaman newt-asset-*: así uninstall/pausa los encuentra y borra sin tocar nada más.
// Se sirven con origen 'self', que la CSP del workbench permite en img-src (D-005).

import { promises as fs } from "node:fs";
import * as path from "node:path";
import { copyFile, exists, removeFile } from "./fsutil";

export const ASSET_PREFIX = "newt-asset-";
const ASSET_NAME_RE = /^newt-asset-[a-z0-9-]+\.[a-z0-9]+$/;

export interface Asset {
  /** Ruta absoluta del archivo original del usuario. */
  source: string;
  /** Nombre destino (único por contenido), ej. newt-asset-wallpaper-1a2b3c4d5e.png */
  name: string;
}

export function isValidAssetName(name: string): boolean {
  return ASSET_NAME_RE.test(name);
}

/** Deja en `dir` exactamente los assets pedidos: copia los que faltan y borra los sobrantes. */
export async function syncAssets(dir: string, assets: readonly Asset[]): Promise<void> {
  const wanted = new Set<string>();
  for (const asset of assets) {
    if (!isValidAssetName(asset.name)) continue;
    wanted.add(asset.name);
    const target = path.join(dir, asset.name);
    if (!(await exists(target))) await copyFile(asset.source, target);
  }
  for (const entry of await fs.readdir(dir)) {
    if (entry.startsWith(ASSET_PREFIX) && !wanted.has(entry)) await removeFile(path.join(dir, entry));
  }
}

export function removeAssets(dir: string): Promise<void> {
  return syncAssets(dir, []);
}
