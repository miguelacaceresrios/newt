// Orquesta aplicar / quitar Newt en una instalación. Sin API vscode: lo usan la extensión
// y el hook vscode:uninstall (src/uninstall.ts).
//
// Garantías:
//   - Backup antes de la primera escritura (regla 1).
//   - Solo cambia el bloque NEWT, la entrada de checksum y archivos newt-* (regla 2).
//   - Idempotente: si ya está aplicado lo mismo, no escribe nada (regla 3).
//   - Si falla la escritura de product.json, revierte workbench.html (nunca deja
//     la instalación a medias con el aviso de "corrupta").

import { promises as fs } from "node:fs";
import * as path from "node:path";
import { ASSET_PREFIX, removeAssets, syncAssets, type Asset } from "./assets";
import { backupState, ensureBackups, removeBackups, type BackupState } from "./backup";
import { atomicWrite, isWritableDir, readText, withLock } from "./fsutil";
import { checksumOf, readChecksum, writeChecksum } from "./integrity";
import { buildBlock, detectEol, insertBlock, readBlockInfo, removeBlock, type BlockInfo } from "./patcher";
import { parseProductInfo, type InstallPaths, type ProductInfo } from "./workbench";

export interface ApplyOptions {
  css: string;
  assets: readonly Asset[];
  fixChecksums: boolean;
  newtVersion: string;
}

export interface ApplyOutcome {
  /** false si ya estaba aplicado exactamente lo mismo. */
  changed: boolean;
  backupCreated: boolean;
}

export async function applyPatch(paths: InstallPaths, opts: ApplyOptions): Promise<ApplyOutcome> {
  return withLock(paths.workbenchDir, async () => {
    const html = await readText(paths.workbenchHtml);
    const product = await readText(paths.productJson);
    const info = parseProductInfo(product);

    const clean = removeBlock(html);
    const next = insertBlock(clean, buildBlock({ version: opts.newtVersion, css: opts.css }, detectEol(html)));
    const productNext = opts.fixChecksums
      ? (writeChecksum(product, paths.checksumKey, checksumOf(next)) ?? product)
      : product;

    // Los assets van antes que el HTML: cuando el bloque apunte a la imagen, ya existe.
    await syncAssets(paths.workbenchDir, opts.assets);
    if (next === html && productNext === product) return { changed: false, backupCreated: false };

    const cleanProduct = writeChecksum(product, paths.checksumKey, checksumOf(clean)) ?? product;
    const backupCreated = await ensureBackups(paths, info, clean, cleanProduct);

    if (next !== html) await atomicWrite(paths.workbenchHtml, next);
    if (productNext !== product) {
      try {
        await atomicWrite(paths.productJson, productNext);
      } catch (err) {
        if (next !== html) await atomicWrite(paths.workbenchHtml, html).catch(() => undefined);
        throw err;
      }
    }
    return { changed: true, backupCreated };
  });
}

export interface RemoveOptions {
  /** true en "Desinstalar"; false en "Pausar" (el backup se conserva). */
  deleteBackups: boolean;
}

export async function removePatch(paths: InstallPaths, opts: RemoveOptions): Promise<{ changed: boolean }> {
  return withLock(paths.workbenchDir, async () => {
    const html = await readText(paths.workbenchHtml);
    const product = await readText(paths.productJson);
    const info = parseProductInfo(product);
    const clean = removeBlock(html);

    // El checksum se recalcula sobre el archivo limpio: si este vuelve a ser el original,
    // el valor coincide con el original y product.json queda byte a byte igual.
    // Solo se toca si Newt intervino (había bloque o hay backup de este commit).
    let productNext = product;
    const newtWasHere = clean !== html || (await backupState(paths, info)) === "valid";
    const current = readChecksum(product, paths.checksumKey);
    if (newtWasHere && current !== null && current !== checksumOf(clean)) {
      productNext = writeChecksum(product, paths.checksumKey, checksumOf(clean)) ?? product;
    }

    if (clean !== html) await atomicWrite(paths.workbenchHtml, clean);
    if (productNext !== product) await atomicWrite(paths.productJson, productNext);
    await removeAssets(paths.workbenchDir);
    if (opts.deleteBackups) await removeBackups(paths);
    return { changed: clean !== html || productNext !== product };
  });
}

// ─── Diagnóstico ────────────────────────────────────────────────────────────

export type ChecksumState = "ok" | "mismatch" | "absent";

export interface Inspection {
  product: ProductInfo;
  block: BlockInfo | null;
  checksum: ChecksumState;
  writable: boolean;
  backup: BackupState;
  /** Indicios de que otra herramienta modificó workbench.html (fuera del bloque NEWT). */
  foreignChanges: string[];
  /** Archivos en la carpeta del workbench que no son de VSCode ni de Newt. */
  extraFiles: string[];
}

const KNOWN_FILES = new Set(["workbench.html", "workbench.js", "workbench-dev.html", "newt-backup.json", "newt.lock"]);

export async function inspect(paths: InstallPaths): Promise<Inspection> {
  const html = await readText(paths.workbenchHtml);
  const product = await readText(paths.productJson);
  const info = parseProductInfo(product);
  const clean = removeBlock(html);
  const stored = readChecksum(product, paths.checksumKey);

  const foreignChanges: string[] = [];
  const count = (re: RegExp) => clean.match(re)?.length ?? 0;
  if (count(/<script\b/gi) > 1) foreignChanges.push("hay <script> adicionales al de VSCode");
  if (count(/<style\b/gi) > 0) foreignChanges.push("hay <style> que no son de Newt");
  if (count(/<link\b/gi) > 1) foreignChanges.push("hay hojas de estilo <link> adicionales");

  const extraFiles = (await fs.readdir(paths.workbenchDir)).filter(
    (f) => !KNOWN_FILES.has(f) && !f.startsWith(ASSET_PREFIX) && !f.endsWith(".newt-bak") && !f.endsWith(".newt-tmp"),
  );

  return {
    product: info,
    block: readBlockInfo(html),
    checksum: stored === null ? "absent" : stored === checksumOf(html) ? "ok" : "mismatch",
    writable: (await isWritableDir(paths.workbenchDir)) && (await isWritableDir(path.dirname(paths.productJson))),
    backup: await backupState(paths, info),
    foreignChanges,
    extraFiles,
  };
}

/** Hash del bloque que hay ahora mismo en disco (null si no hay bloque). */
export async function currentBlockHash(paths: InstallPaths): Promise<string | null> {
  return readBlockInfo(await readText(paths.workbenchHtml))?.hash ?? null;
}
