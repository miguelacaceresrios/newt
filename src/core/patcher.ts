// Inyección y remoción del bloque NEWT en workbench.html. Funciones puras (sin disco).
// Reglas (ver docs/INJECTION.md):
//   - Bloque delimitado por <!-- NEWT:BEGIN v=<ver> h=<hash> --> … <!-- NEWT:END -->.
//   - Se inserta justo antes del último </html>, con el fin de línea del propio archivo
//     (VSCode en Windows usa CRLF): así removeBlock(insertBlock(x)) === x byte a byte.
//   - Idempotente: insertBlock quita cualquier bloque previo antes de insertar.
//   - Solo <style> inline: la CSP del workbench bloquea <script> inline (D-007).

import { createHash } from "node:crypto";
import { NewtError } from "./errors";

const BEGIN = "<!-- NEWT:BEGIN";
const END = "<!-- NEWT:END -->";

// Nuevo RegExp en cada uso: los /g comparten lastIndex.
const blockRe = () => /<!-- NEWT:BEGIN[^>]*-->[\s\S]*?<!-- NEWT:END -->(?:\r?\n)?/g;
const infoRe = /<!-- NEWT:BEGIN v=(\S+) h=([0-9a-f]+) -->/;

export interface Payload {
  /** Versión de Newt que escribe el bloque. */
  version: string;
  /** CSS compuesto de las skins activas. */
  css: string;
}

export interface BlockInfo {
  version: string;
  /** Hash del CSS: permite saber si lo inyectado coincide con la config actual. */
  hash: string;
}

export function detectEol(text: string): "\r\n" | "\n" {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

export function hashCss(css: string): string {
  return createHash("sha256").update(css).digest("hex").slice(0, 12);
}

/** Neutraliza secuencias que cerrarían el <style> o confundirían los marcadores. */
export function escapeCss(css: string): string {
  return css
    .replace(/<\/(style)/gi, "<\\/$1")
    .replace(/<!--/g, "<\\!--")
    .replace(/-->/g, "--\\>");
}

export function buildBlock(payload: Payload, eol: "\r\n" | "\n"): string {
  const body = escapeCss(payload.css).replace(/\r?\n/g, eol);
  return (
    [
      `${BEGIN} v=${payload.version} h=${hashCss(payload.css)} -->`,
      `<style id="newt-skins">`,
      body,
      `</style>`,
      END,
    ].join(eol) + eol
  );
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
