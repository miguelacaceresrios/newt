// Orquesta aplicar / quitar Newt en una instalación. Sin API vscode: lo usan la extensión
// y el hook vscode:uninstall (src/uninstall.ts).
//
// Garantías:
//   - Backup antes de la primera escritura (regla 1).
//   - Solo cambia el bloque NEWT, la entrada de checksum y archivos newt-* (regla 2).
//   - Idempotente: si ya está aplicado lo mismo, no escribe nada (regla 3).
//   - workbench.html solo lleva un cargador fijo (D-014): cambiar de skin escribe newt-skins.css
//     y no vuelve a tocar workbench.html ni product.json.
//   - Si falla la escritura de product.json, revierte workbench.html (nunca deja
//     la instalación a medias con el aviso de "corrupta").

import { promises as fs } from "node:fs";
import * as path from "node:path";
import { ASSET_PREFIX, removeAssets, syncAssets, type Asset } from "./assets";
import { backupState, ensureBackups, removeBackups, type BackupState } from "./backup";
import { atomicWrite, isWritableDir, readText, removeFile, withLock } from "./fsutil";
import { checksumOf, readChecksum, writeChecksum } from "./integrity";
import {
  buildBlock,
  detectEol,
  hasBlock,
  hashCss,
  insertBlock,
  readBlockInfo,
  removeBlock,
  RUNTIME_JS,
  SKINS_CSS,
  type BlockInfo,
} from "./patcher";
import { parseProductInfo, type InstallPaths, type ProductInfo } from "./workbench";

export interface ApplyOptions {
  css: string;
  assets: readonly Asset[];
  fixChecksums: boolean;
  /** Contenido de runtime/newt-runtime.js (lo lee quien llama: core no conoce la extensión). */
  runtime: string;
}

export interface ApplyOutcome {
  /** false si ya estaba aplicado exactamente lo mismo. */
  changed: boolean;
  /** Cambió workbench.html: las ventanas abiertas deben recargar una vez. */
  htmlChanged: boolean;
  /** Cambió el CSS de las skins: las ventanas con el cargador lo ven al instante. */
  cssChanged: boolean;
  backupCreated: boolean;
}

const NOTHING: ApplyOutcome = { changed: false, htmlChanged: false, cssChanged: false, backupCreated: false };

/** Escribe solo si el contenido es distinto; devuelve true si escribió. */
async function writeIfChanged(file: string, data: string): Promise<boolean> {
  if ((await readText(file).catch(() => null)) === data) return false;
  await atomicWrite(file, data);
  return true;
}

export async function applyPatch(paths: InstallPaths, opts: ApplyOptions): Promise<ApplyOutcome> {
  return withLock(paths.workbenchDir, async () => {
    const html = await readText(paths.workbenchHtml);
    // Sin skins y sin cargador no hay nada que hacer: VSCode se queda como está (D-013).
    if (opts.css === "" && !hasBlock(html)) {
      await removeOwnFiles(paths.workbenchDir);
      return NOTHING;
    }

    const product = await readText(paths.productJson);
    const info = parseProductInfo(product);
    const clean = removeBlock(html);
    const next = insertBlock(clean, buildBlock(detectEol(html)));
    const productNext = opts.fixChecksums
      ? (writeChecksum(product, paths.checksumKey, checksumOf(next)) ?? product)
      : product;

    // Primero lo que el cargador enlaza: cuando workbench.html apunte a ellos, ya existen.
    await syncAssets(paths.workbenchDir, opts.assets);
    const runtimeChanged = await writeIfChanged(path.join(paths.workbenchDir, RUNTIME_JS), opts.runtime);
    const cssChanged = await writeIfChanged(path.join(paths.workbenchDir, SKINS_CSS), opts.css);

    let backupCreated = false;
    if (next !== html || productNext !== product) {
      const cleanProduct = writeChecksum(product, paths.checksumKey, checksumOf(clean)) ?? product;
      backupCreated = await ensureBackups(paths, info, clean, cleanProduct);
      if (next !== html) await atomicWrite(paths.workbenchHtml, next);
      if (productNext !== product) {
        try {
          await atomicWrite(paths.productJson, productNext);
        } catch (err) {
          if (next !== html) await atomicWrite(paths.workbenchHtml, html).catch(() => undefined);
          throw err;
        }
      }
    }
    const htmlChanged = next !== html;
    return {
      changed: htmlChanged || productNext !== product || cssChanged || runtimeChanged,
      htmlChanged,
      cssChanged,
      backupCreated,
    };
  });
}

/** Borra los archivos que el cargador enlaza y los assets (nunca toca nada más). */
async function removeOwnFiles(dir: string): Promise<void> {
  await removeAssets(dir);
  await removeFile(path.join(dir, SKINS_CSS));
  await removeFile(path.join(dir, RUNTIME_JS));
}

export interface RemoveOptions {
  /** true en "Desinstalar"; false si se quiere conservar el backup. */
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
    await removeOwnFiles(paths.workbenchDir);
    if (opts.deleteBackups) await removeBackups(paths);
    return { changed: clean !== html || productNext !== product };
  });
}

// ─── Diagnóstico ────────────────────────────────────────────────────────────

export type ChecksumState = "ok" | "mismatch" | "absent";

export interface Inspection {
  product: ProductInfo;
  block: BlockInfo | null;
  /** Hash de newt-skins.css (null si no existe). */
  cssHash: string | null;
  checksum: ChecksumState;
  writable: boolean;
  backup: BackupState;
  /** Indicios de que otra herramienta modificó workbench.html (fuera del bloque NEWT). */
  foreignChanges: string[];
  /** Archivos en la carpeta del workbench que no son de VSCode ni de Newt. */
  extraFiles: string[];
}

const KNOWN_FILES = new Set([
  "workbench.html",
  "workbench.js",
  "workbench-dev.html",
  "newt-backup.json",
  "newt.lock",
  SKINS_CSS,
  RUNTIME_JS,
]);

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
    cssHash: await readText(path.join(paths.workbenchDir, SKINS_CSS)).then(hashCss, () => null),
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
