// Menú de Newt (clic en la status bar) y selectores: skins, wallpaper y opacidad.
// Objetivo: que nadie tenga que editar settings.json a mano.

import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { readConfig, updateSetting } from "../config";
import type { Newt } from "../controller";
import { WALLPAPER_DEFAULTS } from "../skins/settings";

interface Action extends vscode.QuickPickItem {
  run?: () => unknown;
}

const separator = (label: string): Action => ({ label, kind: vscode.QuickPickItemKind.Separator });

export async function showMenu(newt: Newt): Promise<void> {
  const cfg = readConfig();
  const image = typeof cfg.raw["newt.wallpaper.image"] === "string" ? (cfg.raw["newt.wallpaper.image"] as string) : "";
  const items: Action[] = [];

  if (newt.state === "pending") {
    items.push({
      label: "$(refresh) Recargar ventana",
      description: "para ver los últimos cambios",
      run: () => vscode.commands.executeCommand("workbench.action.reloadWindow"),
    });
  }
  items.push(
    newt.enabled
      ? { label: "$(debug-pause) Pausar Newt", description: "VSCode vuelve a su aspecto original", run: () => newt.pause() }
      : { label: "$(play) Activar Newt", run: () => newt.enable() },
    separator("Personalizar"),
    {
      label: "$(symbol-color) Elegir skins…",
      description: cfg.skins.join(", ") || "ninguna",
      run: () => chooseSkins(newt),
    },
    {
      label: "$(file-media) Elegir wallpaper…",
      description: image ? path.basename(image) : "sin imagen",
      run: () => setWallpaper(newt),
    },
  );
  if (image) {
    items.push(
      { label: "$(eye) Intensidad del wallpaper…", run: () => setOpacity(newt) },
      {
        label: "$(settings) Más ajustes del wallpaper",
        description: "ajuste, posición, desenfoque",
        run: () => vscode.commands.executeCommand("workbench.action.openSettings", "newt.wallpaper"),
      },
      { label: "$(close) Quitar wallpaper", run: () => clearWallpaper(newt) },
    );
  }
  items.push(
    separator("Ayuda"),
    { label: "$(book) Guía de inicio", run: () => newt.openGuide() },
    { label: "$(gear) Ajustes de Newt", run: () => vscode.commands.executeCommand("workbench.action.openSettings", "newt.") },
    { label: "$(pulse) Diagnóstico", description: "comprueba que todo esté bien", run: () => newt.doctor() },
    { label: "$(trash) Desinstalar y restaurar VSCode", run: () => newt.uninstall() },
  );

  const pick = await vscode.window.showQuickPick(items, { title: "Newt", placeHolder: "¿Qué quieres hacer?" });
  await pick?.run?.();
}

interface SkinItem extends vscode.QuickPickItem {
  id: string;
}

export async function chooseSkins(newt: Newt): Promise<void> {
  const { skins } = await newt.registry();
  const current = readConfig().skins;
  const items: SkinItem[] = [...skins.values()].map(({ manifest }) => ({
    id: manifest.id,
    label: manifest.name,
    description: manifest.id === "test" ? "prueba" : "",
    detail: manifest.description,
    picked: current.includes(manifest.id),
  }));
  const picked = await vscode.window.showQuickPick(items, {
    canPickMany: true,
    title: "Newt: elige tus skins",
    placeHolder: "Marca las skins que quieres activar y pulsa Enter",
  });
  if (!picked) return;
  if (!(await newt.ensureEnabled())) return;

  const ids = picked.map((p) => p.id);
  // Se conserva el orden previo y las nuevas van al final (la última gana en conflictos).
  const order = [...current.filter((id) => ids.includes(id)), ...ids.filter((id) => !current.includes(id))];
  await updateSetting("skins", order);

  if (order.includes("wallpaper") && !readConfig().raw["newt.wallpaper.image"]) {
    await setWallpaper(newt); // sin imagen el wallpaper no se ve: se pide directamente
    return;
  }
  await newt.apply("user");
}

export async function setWallpaper(newt: Newt): Promise<void> {
  const cfg = readConfig();
  const current = typeof cfg.raw["newt.wallpaper.image"] === "string" ? (cfg.raw["newt.wallpaper.image"] as string) : "";
  const uris = await vscode.window.showOpenDialog({
    title: "Newt: elige una imagen de fondo",
    openLabel: "Usar como wallpaper",
    canSelectMany: false,
    defaultUri: vscode.Uri.file(current ? path.dirname(current) : path.join(os.homedir(), "Pictures")),
    filters: { Imágenes: ["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp", "svg"] },
  });
  const file = uris?.[0];
  if (!file) return;
  if (!(await newt.ensureEnabled())) return;

  await updateSetting("wallpaper.image", file.fsPath);
  const skins = readConfig().skins;
  if (!skins.includes("wallpaper")) await updateSetting("skins", [...skins, "wallpaper"]);
  if (!current) await pickOpacity(); // la primera vez se ofrece elegir intensidad
  await newt.apply("user");
}

export async function setOpacity(newt: Newt): Promise<void> {
  if (await pickOpacity()) await newt.apply("user");
}

/** Devuelve true si el usuario eligió una opacidad. */
async function pickOpacity(): Promise<boolean> {
  const raw = readConfig().raw["newt.wallpaper.opacity"];
  const current = typeof raw === "number" ? raw : WALLPAPER_DEFAULTS.opacity;
  const presets = [
    { name: "Sutil", value: 0.06 },
    { name: "Suave", value: 0.12, hint: "recomendado" },
    { name: "Media", value: 0.2 },
    { name: "Intensa", value: 0.35, hint: "puede dificultar la lectura" },
  ];
  const pick = await vscode.window.showQuickPick(
    presets.map((p) => ({
      label: `${p.name} · ${Math.round(p.value * 100)}%`,
      description: [p.value === current ? "actual" : "", p.hint ?? ""].filter(Boolean).join(" · "),
      value: p.value,
    })),
    { title: "Newt: intensidad del wallpaper", placeHolder: "Puedes ajustarla con precisión en newt.wallpaper.opacity" },
  );
  if (!pick) return false;
  await updateSetting("wallpaper.opacity", pick.value);
  return true;
}

export async function clearWallpaper(newt: Newt): Promise<void> {
  await updateSetting("wallpaper.image", undefined);
  const skins = readConfig().skins;
  if (skins.includes("wallpaper")) await updateSetting("skins", skins.filter((s) => s !== "wallpaper"));
  if (newt.enabled) await newt.apply("user");
}
