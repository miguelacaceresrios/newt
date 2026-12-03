// Backup de los archivos que Newt toca:
//   workbench.html → workbench.html.newt-bak   (siempre la versión LIMPIA, sin bloque NEWT)
//   product.json   → product.json.newt-bak     (con el checksum original)
//   newt-backup.json (junto a workbench.html)  → { commit, version, createdAt }
// Un backup solo es válido para el commit de VSCode con el que se creó: tras un update
// se considera obsoleto y se rehace, para no restaurar nunca archivos de otra versión.

import { promises as fs } from "node:fs";
import * as path from "node:path";
import { atomicWrite, exists, removeFile } from "./fsutil";
import type { InstallPaths, ProductInfo } from "./workbench";

export interface BackupMeta {
  commit: string;
  version: string;
  createdAt: string;
}

export type BackupState = "valid" | "stale" | "none";

export function backupPaths(paths: InstallPaths) {
  return {
    workbench: `${paths.workbenchHtml}.newt-bak`,
    product: `${paths.productJson}.newt-bak`,
    meta: path.join(paths.workbenchDir, "newt-backup.json"),
  };
}

export async function readBackupMeta(paths: InstallPaths): Promise<BackupMeta | null> {
  try {
    const raw = JSON.parse(await fs.readFile(backupPaths(paths).meta, "utf8")) as Partial<BackupMeta>;
    if (typeof raw.commit !== "string" || typeof raw.version !== "string") return null;
    return { commit: raw.commit, version: raw.version, createdAt: String(raw.createdAt ?? "") };
  } catch {
    return null;
  }
}

export async function backupState(paths: InstallPaths, info: ProductInfo): Promise<BackupState> {
  const b = backupPaths(paths);
  const meta = await readBackupMeta(paths);
  if (!meta || !(await exists(b.workbench)) || !(await exists(b.product))) return "none";
  return meta.commit === info.commit ? "valid" : "stale";
}

/**
 * Crea (o rehace si está obsoleto) el backup. `cleanWorkbench` y `cleanProduct` deben ser
 * las versiones sin modificaciones de Newt. Devuelve true si escribió un backup nuevo.
 */
export async function ensureBackups(
  paths: InstallPaths,
  info: ProductInfo,
  cleanWorkbench: string,
  cleanProduct: string,
): Promise<boolean> {
  if ((await backupState(paths, info)) === "valid") return false;
  const b = backupPaths(paths);
  await atomicWrite(b.workbench, cleanWorkbench);
  await atomicWrite(b.product, cleanProduct);
  const meta: BackupMeta = { commit: info.commit, version: info.version, createdAt: new Date().toISOString() };
  await atomicWrite(b.meta, JSON.stringify(meta, null, 2) + "\n");
  return true;
}

export async function removeBackups(paths: InstallPaths): Promise<void> {
  const b = backupPaths(paths);
  await removeFile(b.workbench);
  await removeFile(b.product);
  await removeFile(b.meta);
}
