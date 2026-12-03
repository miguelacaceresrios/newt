// Contrato de una skin (espejo de skins/<id>/skin.json). Ver docs/SKINS.md.
// validateManifest no lanza: una skin inválida se reporta y se omite sin romper el resto.

export interface SkinManifest {
  /** kebab-case, único, igual al nombre de la carpeta. */
  id: string;
  name: string;
  /** semver */
  version: string;
  description: string;
  /** Rutas relativas a la carpeta de la skin, concatenadas en orden. */
  css: string[];
  /** Aún no soportado: la CSP del workbench bloquea <script> inline (D-007). */
  js: string[];
  /** Claves newt.* que la skin lee; compose.ts las expone como variables CSS. */
  settings: string[];
  /** ids incompatibles. */
  conflicts: string[];
}

export interface Skin {
  manifest: SkinManifest;
  /** Carpeta absoluta de la skin. */
  dir: string;
}

export type ValidationResult = { ok: true; manifest: SkinManifest } | { ok: false; error: string };

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

export function validateManifest(raw: unknown, folderName: string): ValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "skin.json debe ser un objeto JSON" };
  }
  const o = raw as Record<string, unknown>;
  const errors: string[] = [];

  const id = typeof o.id === "string" ? o.id : "";
  if (!ID_RE.test(id)) errors.push(`"id" debe ser kebab-case (recibido: ${JSON.stringify(o.id)})`);
  else if (id !== folderName) errors.push(`"id" (${id}) debe coincidir con el nombre de la carpeta (${folderName})`);

  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (!name) errors.push(`"name" es obligatorio`);

  const version = typeof o.version === "string" ? o.version : "";
  if (!SEMVER_RE.test(version)) errors.push(`"version" debe ser semver (ej. 1.0.0)`);

  const list = (field: string): string[] => {
    const v = o[field];
    if (v === undefined) return [];
    if (!Array.isArray(v) || !v.every((x) => typeof x === "string")) {
      errors.push(`"${field}" debe ser una lista de textos`);
      return [];
    }
    return v as string[];
  };
  const css = list("css");
  const js = list("js");
  const settings = list("settings");
  const conflicts = list("conflicts");
  const badSetting = settings.find((s) => !s.startsWith("newt."));
  if (badSetting) errors.push(`"settings" solo admite claves newt.* (recibido: ${badSetting})`);

  if (errors.length > 0) return { ok: false, error: errors.join("; ") };
  const description = typeof o.description === "string" ? o.description : "";
  return { ok: true, manifest: { id, name, version, description, css, js, settings, conflicts } };
}
