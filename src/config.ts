// Lectura y escritura de settings newt.*. Todos tienen scope "application" (package.json):
// Newt modifica la instalación global, así que un workspace no puede cambiarlo.

import * as vscode from "vscode";

export interface NewtConfig {
  skins: string[];
  autoReinject: boolean;
  fixChecksums: boolean;
  showStatusBar: boolean;
  /** Valores crudos newt.* que las skins pueden leer (se validan en skins/settings.ts). */
  raw: Record<string, unknown>;
}

const SKIN_SETTINGS = [
  "newt.wallpaper.image",
  "newt.wallpaper.opacity",
  "newt.wallpaper.size",
  "newt.wallpaper.position",
  "newt.wallpaper.blur",
  "newt.wallpaper.area",
  "newt.wallpaper.style",
  "newt.wallpaper.imageLight",
  "newt.wallpaper.images",
  "newt.wallpaper.rotateMinutes",
] as const;

export function readConfig(): NewtConfig {
  const c = vscode.workspace.getConfiguration("newt");
  const skins = c.get<unknown>("skins");
  const root = vscode.workspace.getConfiguration();
  const raw: Record<string, unknown> = {};
  for (const key of SKIN_SETTINGS) raw[key] = root.get<unknown>(key);
  return {
    skins: Array.isArray(skins) ? skins.filter((s): s is string => typeof s === "string") : [],
    autoReinject: c.get<boolean>("autoReinject", true),
    fixChecksums: c.get<boolean>("fixChecksums", true),
    showStatusBar: c.get<boolean>("showStatusBar", true),
    raw,
  };
}

/** Escribe un setting newt.* en la configuración de usuario. */
export function updateSetting(key: string, value: unknown): Thenable<void> {
  return vscode.workspace.getConfiguration("newt").update(key, value, vscode.ConfigurationTarget.Global);
}
