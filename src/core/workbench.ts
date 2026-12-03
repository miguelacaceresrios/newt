// Localiza workbench.html y product.json de una instalación de VSCode.
// Base: appRoot (vscode.env.appRoot en la extensión; en Windows ya apunta a la carpeta
// versionada <hash>/resources/app).
// Orden de búsqueda:
//   1. La clave de checksum que declara product.json (vs/code/electron-*/workbench/workbench.html):
//      es la fuente más fiable porque la escribe el propio build de VSCode.
//   2. Sondeo de candidatos conocidos (electron-browser, electron-sandbox) para forks sin checksums.

import * as path from "node:path";
import { NewtError } from "./errors";
import { exists, readText } from "./fsutil";

export interface InstallPaths {
  appRoot: string;
  productJson: string;
  workbenchDir: string;
  workbenchHtml: string;
  /** Clave en product.json → checksums, ej. "vs/code/electron-browser/workbench/workbench.html". */
  checksumKey: string;
}

export interface ProductInfo {
  version: string;
  commit: string;
  name: string;
}

const CANDIDATE_DIRS = ["electron-browser", "electron-sandbox"] as const;
const KEY_RE = /"(vs\/code\/electron-[a-z-]+\/workbench\/workbench\.html)"\s*:/;

export async function resolvePaths(appRoot: string): Promise<InstallPaths> {
  const productJson = path.join(appRoot, "product.json");
  const productText = await readText(productJson).catch(() => "");

  const keys: string[] = [];
  const declared = KEY_RE.exec(productText)?.[1];
  if (declared) keys.push(declared);
  for (const dir of CANDIDATE_DIRS) keys.push(`vs/code/${dir}/workbench/workbench.html`);

  for (const checksumKey of keys) {
    const workbenchHtml = path.join(appRoot, "out", ...checksumKey.split("/"));
    if (await exists(workbenchHtml)) {
      return { appRoot, productJson, workbenchHtml, workbenchDir: path.dirname(workbenchHtml), checksumKey };
    }
  }

  const version = parseProductInfo(productText).version;
  throw new NewtError(
    "NOT_FOUND",
    `No se encontró workbench.html en esta instalación de VSCode (versión ${version}).`,
    appRoot,
  );
}

export function parseProductInfo(productText: string): ProductInfo {
  try {
    const p = JSON.parse(productText) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    return {
      version: str(p.version) || "desconocida",
      commit: str(p.commit),
      name: str(p.nameLong) || str(p.nameShort),
    };
  } catch {
    return { version: "desconocida", commit: "", name: "" };
  }
}
