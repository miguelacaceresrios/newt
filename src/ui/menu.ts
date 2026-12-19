// Menú de Newt (clic en la status bar) y selectores: skins, wallpaper y opacidad.
// Objetivo: que nadie tenga que editar settings.json a mano.
// Con el cargador activo (D-014) los selectores enseñan cada opción al instante, antes de
// guardarla; Esc devuelve lo que había.

import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { readConfig, updateSetting, type NewtConfig } from "../config";
import type { Newt } from "../controller";
import { AUTO_SKINS, WALLPAPER_DEFAULTS } from "../skins/settings";

interface Action extends vscode.QuickPickItem {
  run?: () => unknown;
}

const separator = (label: string): Action => ({ label, kind: vscode.QuickPickItemKind.Separator });

export async function showMenu(newt: Newt): Promise<void> {
  const cfg = readConfig();
  const image = typeof cfg.raw["newt.wallpaper.image"] === "string" ? (cfg.raw["newt.wallpaper.image"] as string) : "";
  const images = Array.isArray(cfg.raw["newt.wallpaper.images"]) ? (cfg.raw["newt.wallpaper.images"] as unknown[]) : [];
  const editorOnly = cfg.raw["newt.wallpaper.area"] === "editor";
  const translucent = cfg.raw["newt.wallpaper.style"] !== "overlay";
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
    { label: "$(layout-sidebar-left) Abrir panel de Newt", description: "todo a la vista, con deslizadores", run: () => vscode.commands.executeCommand("newt.openPanel") },
    { label: "$(sparkle) Presets…", description: "combinaciones listas para usar", run: () => choosePreset(newt) },
    {
      label: "$(symbol-color) Elegir skins…",
      description: cfg.skins.join(", ") || "ninguna",
      run: () => chooseSkins(newt),
    },
    {
      label: "$(file-media) Elegir wallpaper…",
      description: images.length > 1 ? `${images.length} imágenes que rotan` : image ? path.basename(image) : "sin imagen",
      run: () => setWallpaper(newt),
    },
  );
  if (image || images.length > 0) {
    items.push(
      { label: "$(eye) Intensidad del wallpaper…", run: () => setOpacity(newt) },
      {
        label: translucent ? "$(layers) Wallpaper como velo" : "$(layers-active) Interfaz translúcida",
        description: translucent ? "ahora: translúcida" : "ahora: velo encima",
        run: () => setStyle(newt, translucent ? "overlay" : "translucent"),
      },
      {
        label: editorOnly ? "$(window) Wallpaper en toda la ventana" : "$(code) Wallpaper solo detrás del editor",
        description: editorOnly ? "ahora: solo el editor" : "ahora: toda la ventana",
        run: () => setArea(newt, editorOnly ? "window" : "editor"),
      },
      { label: "$(color-mode) Imagen para tema claro…", run: () => setLightImage(newt) },
      { label: "$(sync) Rotar varias imágenes…", run: () => setRotation(newt) },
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

/** Configuración actual con cambios encima, para enseñarla sin guardarla. */
function withChanges(skins: string[], raw: Record<string, unknown> = {}): NewtConfig {
  const cfg = readConfig();
  return { ...cfg, skins, raw: { ...cfg.raw, ...raw } };
}

export function chooseSkins(newt: Newt): Promise<void> {
  return new Promise((resolve) => {
    void (async () => {
      const { skins } = await newt.registry();
      const current = readConfig().skins;
      const items: SkinItem[] = [...skins.values()].filter(({ manifest }) => !AUTO_SKINS.has(manifest.id)).map(({ manifest }) => ({
        id: manifest.id,
        label: manifest.name,
        description: manifest.id === "test" ? "prueba" : "",
        detail: manifest.description,
      }));
      // Se conserva el orden previo y las nuevas van al final (la última gana en conflictos).
      const order = (sel: readonly SkinItem[]) => {
        const ids = sel.map((p) => p.id);
        return [...current.filter((id) => ids.includes(id)), ...ids.filter((id) => !current.includes(id))];
      };

      const qp = vscode.window.createQuickPick<SkinItem>();
      qp.title = "Newt: elige tus skins";
      qp.canSelectMany = true;
      qp.matchOnDetail = true;
      qp.items = items;
      qp.selectedItems = items.filter((i) => current.includes(i.id));
      qp.placeholder = newt.enabled
        ? "Marca y desmarca: se ve al instante. Enter guarda, Esc deshace."
        : "Marca las skins que quieres activar y pulsa Enter";

      let accepted = false;
      let previewed = false;
      let timer: NodeJS.Timeout | undefined;
      qp.onDidChangeSelection((sel) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          previewed = newt.preview(withChanges(order(sel))) || previewed;
        }, 200);
      });
      qp.onDidAccept(() => {
        accepted = true;
        qp.hide();
      });
      qp.onDidHide(() => {
        clearTimeout(timer);
        const picked = order(qp.selectedItems);
        qp.dispose();
        void (async () => {
          if (!accepted) {
            if (previewed) await newt.apply("preview"); // vuelve a lo guardado
            return;
          }
          if (!(await newt.ensureEnabled())) return;
          await updateSetting("skins", picked);
          const raw = readConfig().raw;
          const hasImage = Boolean(raw["newt.wallpaper.image"]) || (Array.isArray(raw["newt.wallpaper.images"]) && raw["newt.wallpaper.images"].length > 0);
          if (picked.includes("wallpaper") && !hasImage) {
            await setWallpaper(newt); // sin imagen el wallpaper no se ve: se pide directamente
            return;
          }
          await newt.apply("user");
        })().finally(resolve);
      });
      qp.show();
    })();
  });
}

export interface Preset extends vscode.QuickPickItem {
  skins: string[];
  wallpaper?: { opacity: number; blur: number; area: "window" | "editor"; style: "overlay" | "translucent" };
}

export const PRESETS: Preset[] = [
  { label: "$(sparkle) Minimal", detail: "Scrollbar fino, pestañas con acento y animaciones suaves. Sin imagen.", skins: ["scrollbar", "tabs", "motion"] },
  {
    label: "$(coffee) Cozy",
    detail: "Interfaz translúcida: el wallpaper se ve a través de los paneles, algo desenfocado.",
    skins: ["wallpaper", "scrollbar", "tabs", "motion"],
    wallpaper: { opacity: 0.25, blur: 6, area: "window", style: "translucent" },
  },
  {
    label: "$(eye) Focus",
    detail: "Wallpaper muy tenue solo detrás del código, sin animaciones.",
    skins: ["wallpaper", "scrollbar"],
    wallpaper: { opacity: 0.08, blur: 12, area: "editor", style: "overlay" },
  },
  { label: "$(circle-slash) Original", detail: "Sin skins: VSCode tal como viene.", skins: [] },
];

export const presetRaw = (p: Preset): Record<string, unknown> =>
  p.wallpaper
    ? {
        "newt.wallpaper.opacity": p.wallpaper.opacity,
        "newt.wallpaper.blur": p.wallpaper.blur,
        "newt.wallpaper.area": p.wallpaper.area,
        "newt.wallpaper.style": p.wallpaper.style,
      }
    : {};

export function choosePreset(newt: Newt): Promise<void> {
  return new Promise((resolve) => {
    const qp = vscode.window.createQuickPick<Preset>();
    qp.title = "Newt: presets";
    qp.items = PRESETS;
    qp.placeholder = newt.enabled ? "Muévete por la lista: cada preset se ve al instante. Enter lo guarda." : "Elige un preset";
    let accepted = false;
    let previewed = false;
    qp.onDidChangeActive(([p]) => {
      if (p) previewed = newt.preview(withChanges(p.skins, presetRaw(p))) || previewed;
    });
    qp.onDidAccept(() => {
      accepted = true;
      qp.hide();
    });
    qp.onDidHide(() => {
      const preset = qp.activeItems[0];
      qp.dispose();
      void (async () => {
        if (!accepted || !preset) {
          if (previewed) await newt.apply("preview");
          return;
        }
        await applyPreset(newt, preset);
      })().finally(resolve);
    });
    qp.show();
  });
}

/** Guarda un preset; si pide wallpaper y no hay imagen, la pide. */
export async function applyPreset(newt: Newt, preset: Preset): Promise<void> {
  if (!(await newt.ensureEnabled())) return;
  for (const [key, value] of Object.entries(presetRaw(preset))) await updateSetting(key.replace(/^newt\./, ""), value);
  await updateSetting("skins", preset.skins);
  const raw = readConfig().raw;
  const hasImage = Boolean(raw["newt.wallpaper.image"]) || (Array.isArray(raw["newt.wallpaper.images"]) && raw["newt.wallpaper.images"].length > 0);
  if (preset.wallpaper && !hasImage) {
    await setWallpaper(newt, false);
    return;
  }
  await newt.apply("user");
}

export async function setWallpaper(newt: Newt, askOpacity = true): Promise<void> {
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
  if (!current && askOpacity) await pickOpacity(); // la primera vez se ofrece elegir intensidad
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

async function pickImages(title: string, many: boolean): Promise<vscode.Uri[] | undefined> {
  return vscode.window.showOpenDialog({
    title,
    openLabel: "Usar",
    canSelectMany: many,
    defaultUri: vscode.Uri.file(path.join(os.homedir(), "Pictures")),
    filters: { Imágenes: ["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp", "svg"] },
  });
}

export async function setArea(newt: Newt, area: "window" | "editor"): Promise<void> {
  await updateSetting("wallpaper.area", area);
  await newt.apply("user");
}

export async function setStyle(newt: Newt, style: "overlay" | "translucent"): Promise<void> {
  await updateSetting("wallpaper.style", style);
  await newt.apply("user");
}

export async function setLightImage(newt: Newt): Promise<void> {
  const file = (await pickImages("Newt: imagen para temas claros", false))?.[0];
  if (!file) return;
  await updateSetting("wallpaper.imageLight", file.fsPath);
  await newt.apply("user");
}

export async function setRotation(newt: Newt): Promise<void> {
  const files = await pickImages("Newt: elige varias imágenes para rotar", true);
  if (!files || files.length === 0) return;
  const pick = await vscode.window.showQuickPick(
    [
      { label: "Cada 30 minutos", minutes: 30 },
      { label: "Cada hora", minutes: 60 },
      { label: "Cada 4 horas", minutes: 240 },
      { label: "Cada día", minutes: 1440 },
    ],
    { title: `Newt: ${files.length} imágenes · ¿cada cuánto cambian?` },
  );
  if (!pick) return;
  if (!(await newt.ensureEnabled())) return;
  await updateSetting("wallpaper.images", files.map((f) => f.fsPath));
  await updateSetting("wallpaper.rotateMinutes", pick.minutes);
  const skins = readConfig().skins;
  if (!skins.includes("wallpaper")) await updateSetting("skins", [...skins, "wallpaper"]);
  await newt.apply("user");
}

export async function clearWallpaper(newt: Newt): Promise<void> {
  await updateSetting("wallpaper.image", undefined);
  await updateSetting("wallpaper.images", undefined);
  await updateSetting("wallpaper.imageLight", undefined);
  const skins = readConfig().skins;
  if (skins.includes("wallpaper")) await updateSetting("skins", skins.filter((s) => s !== "wallpaper"));
  if (newt.enabled) await newt.apply("user");
}
