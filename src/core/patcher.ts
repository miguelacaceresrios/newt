// Cargador de Newt en workbench.html. Funciones puras (sin disco).
// Reglas (ver docs/INJECTION.md):
//   - Bloque delimitado por <!-- NEWT:BEGIN v=<formato> h=<hash> --> … <!-- NEWT:END -->.
//   - Se inserta justo antes del último </html>, con el fin de línea del propio archivo
//     (VSCode en Windows usa CRLF): así removeBlock(insertBlock(x)) === x byte a byte.
//   - Idempotente: insertBlock quita cualquier bloque previo antes de insertar.
//   - El bloque es FIJO: solo enlaza newt-skins.css y newt-runtime.js (D-014). El CSS de las
//     skins vive en ese archivo, así que cambiar de skin no toca workbench.html (ni su checksum).

import { createHash } from "node:crypto";
import { NewtError } from "./errors";

const BEGIN = "<!-- NEWT:BEGIN";
const END = "<!-- NEWT:END -->";

/** Formato del cargador. Cambiarlo obliga a recargar las ventanas una vez. */
export const LOADER_FORMAT = "2";
export const SKINS_CSS = "newt-skins.css";
export const RUNTIME_JS = "newt-runtime.js";

// Nuevo RegExp en cada uso: los /g comparten lastIndex.
const blockRe = () => /<!-- NEWT:BEGIN[^>]*-->[\s\S]*?<!-- NEWT:END -->(?:\r?\n)?/g;
const infoRe = /<!-- NEWT:BEGIN v=(\S+) h=([0-9a-f]+) -->/;

export interface BlockInfo {
  /** Formato del cargador (o versión de Newt en bloques antiguos con CSS inline). */
  version: string;
  hash: string;
}

export function detectEol(text: string): "\r\n" | "\n" {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

export function hashCss(css: string): string {
  return createHash("sha256").update(css).digest("hex").slice(0, 12);
}

const LOADER_LINES = [
  `<link rel="stylesheet" id="newt-skins-link" href="./${SKINS_CSS}">`,
  `<script src="./${RUNTIME_JS}"></script>`,
];

/** Hash del cargador actual: lo que una ventana necesita haber cargado para ver Newt en vivo. */
export const LOADER_HASH = hashCss(LOADER_LINES.join("\n"));

export function buildBlock(eol: "\r\n" | "\n"): string {
  return [`${BEGIN} v=${LOADER_FORMAT} h=${LOADER_HASH} -->`, ...LOADER_LINES, END].join(eol) + eol;
}

export function hasBlock(html: string): boolean {
  return html.includes(BEGIN);
}

export function removeBlock(html: string): string {
  return html.replace(blockRe(), "");
}

export function insertBlock(html: string, block: string): string {
  const clean = removeBlock(html);
  const at = clean.lastIndexOf("</html>");
  if (at < 0) {
    throw new NewtError("MALFORMED", "workbench.html no contiene </html>: formato inesperado, no se modifica.");
  }
  return clean.slice(0, at) + block + clean.slice(at);
}

export function readBlockInfo(html: string): BlockInfo | null {
  const m = infoRe.exec(html);
  return m ? { version: m[1] ?? "", hash: m[2] ?? "" } : null;
}
