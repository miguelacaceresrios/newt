// Checksums de product.json.
// VSCode guarda en product.json → "checksums" el sha256 (base64 sin padding) de varios
// archivos, incluido workbench.html. Si no coincide, muestra "Your Code installation
// appears to be corrupt" y marca la ventana como [Unsupported].
// Se edita el TEXTO de product.json (no JSON.parse/stringify) para cambiar solo el valor
// de esa entrada y conservar el resto del archivo byte a byte.

import { createHash } from "node:crypto";

export function checksumOf(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("base64").replace(/=+$/, "");
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const entryRe = (key: string) => new RegExp(`("${escapeRegExp(key)}"\\s*:\\s*")([^"]*)(")`);

/** Valor actual de la entrada, o null si product.json no la tiene (forks como VSCodium). */
export function readChecksum(productText: string, key: string): string | null {
  return entryRe(key).exec(productText)?.[2] ?? null;
}

/** Devuelve el texto con la entrada actualizada, o null si la entrada no existe. */
export function writeChecksum(productText: string, key: string, value: string): string | null {
  const re = entryRe(key);
  if (!re.test(productText)) return null;
  return productText.replace(re, (_all, before: string, _old: string, after: string) => before + value + after);
}
