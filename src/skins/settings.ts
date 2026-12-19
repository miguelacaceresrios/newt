// Convierte settings newt.* en valores CSS seguros. VSCode NO valida en tiempo de ejecución
// lo que el usuario escribe en settings.json, así que aquí se valida todo: un valor raro se
// sustituye por el default con un aviso, nunca llega tal cual al CSS inyectado.
// Funciones puras salvo `stat` (inyectado para poder testear sin disco).

import { createHash } from "node:crypto";
import * as path from "node:path";
import type { Asset } from "../core/assets";

/** Algo ligado a un setting concreto: solo importa si alguna skin activa lo usa. */
export interface ForSetting {
  setting: string;
}

export interface ResolvedSettings {
  /** clave de setting → valor CSS ya validado. */
  values: Map<string, string>;
  assets: (Asset & ForSetting)[];
  warnings: (ForSetting & { message: string })[];
}

export interface FileStat {
  size: number;
  mtimeMs: number;
}

export interface ResolveEnv {
  homeDir: string;
  /** Hora actual en ms (rotación de wallpapers); inyectable para tests. */
  now?: number;
  stat(p: string): Promise<FileStat | null>;
}

export const WALLPAPER_DEFAULTS = { opacity: 0.12, size: "cover", position: "center", blur: 0, area: "window" } as const;
export const WALLPAPER_AREAS = ["window", "editor"] as const;
const MAX_ROTATE_MINUTES = 7 * 24 * 60;
export const WALLPAPER_POSITIONS = ["center", "top", "bottom", "left", "right"] as const;
const SIZES = new Set(["cover", "contain", "auto"]);
const POSITIONS = new Set<string>(WALLPAPER_POSITIONS);
const MAX_BLUR_PX = 40;
/** A partir de aquí se avisa: la imagen se carga en cada ventana al arrancar. */
export const LARGE_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".bmp", ".svg"]);

/** newt.wallpaper.opacity → --newt-wallpaper-opacity · newt.wallpaper.imageLight → --newt-wallpaper-image-light */
export function cssVarName(settingKey: string): string {
  return "--" + settingKey.replace(/\./g, "-").replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
}

/** Normaliza la ruta tal y como la suele pegar un usuario: con comillas, ~ o ${userHome}. */
export function normalizeImagePath(input: string, homeDir: string): string {
  let p = input.trim().replace(/^["']|["']$/g, "");
  if (p === "~" || p.startsWith("~/") || p.startsWith("~\\")) p = path.join(homeDir, p.slice(1));
  p = p.replace(/\$\{userHome\}/g, homeDir);
  return p;
}

export const WALLPAPER_STYLES = ["overlay", "translucent"] as const;
/** Skins que no se eligen a mano: las añade skinOrder según los settings. */
export const AUTO_SKINS: ReadonlySet<string> = new Set(["translucent"]);

/**
 * Orden real de skins: el elegido por el usuario (sin las automáticas) y, si el wallpaper está
 * activo y newt.wallpaper.style no es «overlay» (translúcido es el default), «translucent» al final para que gane.
 */
export function skinOrder(skins: readonly string[], raw: Record<string, unknown>): string[] {
  const order = skins.filter((s) => !AUTO_SKINS.has(s));
  if (order.includes("wallpaper") && raw["newt.wallpaper.style"] !== "overlay") order.push("translucent");
  return order;
}

/** Minutos de rotación ya validados (0 = sin rotar): el controlador programa el siguiente cambio. */
export function rotationMinutes(raw: Record<string, unknown>): number {
  const v = raw["newt.wallpaper.rotateMinutes"];
  const images = raw["newt.wallpaper.images"];
  if (!Array.isArray(images) || images.length < 2 || typeof v !== "number" || !Number.isFinite(v)) return 0;
  return Math.round(Math.min(MAX_ROTATE_MINUTES, Math.max(0, v)));
}

export async function resolveSettings(raw: Record<string, unknown>, env: ResolveEnv): Promise<ResolvedSettings> {
  const values = new Map<string, string>();
  const assets: ResolvedSettings["assets"] = [];
  const warnings: ResolvedSettings["warnings"] = [];
  const warn = (setting: string, message: string) => warnings.push({ setting, message });

  // newt.wallpaper.opacity
  const OPACITY = "newt.wallpaper.opacity";
  const opacity = raw[OPACITY];
  let op: number = WALLPAPER_DEFAULTS.opacity;
  if (typeof opacity === "number" && Number.isFinite(opacity)) op = Math.min(1, Math.max(0, opacity));
  else if (opacity !== undefined) warn(OPACITY, `${OPACITY} debe ser un número entre 0 y 1; se usa ${op}.`);
  values.set(OPACITY, String(op));

  // newt.wallpaper.size
  const SIZE = "newt.wallpaper.size";
  const size = raw[SIZE];
  let sz: string = WALLPAPER_DEFAULTS.size;
  if (typeof size === "string" && SIZES.has(size)) sz = size;
  else if (size !== undefined) warn(SIZE, `${SIZE} debe ser cover, contain o auto; se usa ${sz}.`);
  values.set(SIZE, sz);

  // newt.wallpaper.position
  const POSITION = "newt.wallpaper.position";
  const position = raw[POSITION];
  let pos: string = WALLPAPER_DEFAULTS.position;
  if (typeof position === "string" && POSITIONS.has(position)) pos = position;
  else if (position !== undefined) warn(POSITION, `${POSITION} debe ser ${WALLPAPER_POSITIONS.join(", ")}; se usa ${pos}.`);
  values.set(POSITION, pos);

  // newt.wallpaper.blur (px)
  const BLUR = "newt.wallpaper.blur";
  const blur = raw[BLUR];
  let bl: number = WALLPAPER_DEFAULTS.blur;
  if (typeof blur === "number" && Number.isFinite(blur)) bl = Math.round(Math.min(MAX_BLUR_PX, Math.max(0, blur)));
  else if (blur !== undefined) warn(BLUR, `${BLUR} debe ser un número de píxeles entre 0 y ${MAX_BLUR_PX}; se usa ${bl}.`);
  values.set(BLUR, `${bl}px`);

  // newt.wallpaper.area: dónde se ve la imagen. 0 = toda la ventana, 1 = solo el editor
  // (el CSS reparte la opacidad entre dos capas con este número).
  const AREA = "newt.wallpaper.area";
  const area = raw[AREA];
  let ar: string = WALLPAPER_DEFAULTS.area;
  if (typeof area === "string" && (WALLPAPER_AREAS as readonly string[]).includes(area)) ar = area;
  else if (area !== undefined) warn(AREA, `${AREA} debe ser ${WALLPAPER_AREAS.join(" o ")}; se usa ${ar}.`);
  values.set(AREA, ar === "editor" ? "1" : "0");

  // newt.wallpaper.style: no es una variable CSS; lo usa skinOrder. Aquí solo se avisa.
  const STYLE = "newt.wallpaper.style";
  const style = raw[STYLE];
  if (style !== undefined && !(WALLPAPER_STYLES as readonly unknown[]).includes(style)) {
    warn(STYLE, `${STYLE} debe ser ${WALLPAPER_STYLES.join(" o ")}; se usa translucent.`);
  }

  // Imágenes: se copian junto a workbench.html y se referencian relativas (D-005).
  const resolveImage = async (setting: string, input: string, kind: string, target = setting): Promise<boolean> => {
    const file = normalizeImagePath(input, env.homeDir);
    const ext = path.extname(file).toLowerCase();
    if (!path.isAbsolute(file)) {
      warn(setting, `La ruta del wallpaper debe ser absoluta: ${file}`);
      return false;
    }
    if (!IMAGE_EXT.has(ext)) {
      warn(setting, `Formato de imagen no soportado (${ext || "sin extensión"}). Usa png, jpg, gif, webp, avif, bmp o svg.`);
      return false;
    }
    const stat = await env.stat(file);
    if (!stat) {
      warn(setting, `No se encontró la imagen del wallpaper: ${file}`);
      return false;
    }
    // El nombre cambia si cambia el archivo: evita que VSCode muestre una versión cacheada.
    const id = createHash("sha256").update(`${file}|${stat.size}|${stat.mtimeMs}`).digest("hex").slice(0, 10);
    const name = `newt-asset-${kind}-${id}${ext}`;
    assets.push({ setting: target, source: file, name });
    values.set(target, `url("./${name}")`);
    if (stat.size > LARGE_IMAGE_BYTES) {
      const mb = (stat.size / 1024 / 1024).toFixed(1);
      warn(setting, `La imagen del wallpaper pesa ${mb} MB: puede retrasar la apertura de cada ventana. Mejor una de menos de 8 MB (jpg o webp).`);
    }
    return true;
  };
  const text = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);

  // newt.wallpaper.images + rotateMinutes: si hay lista, sustituye a newt.wallpaper.image.
  const IMAGE = "newt.wallpaper.image";
  const IMAGES = "newt.wallpaper.images";
  const ROTATE = "newt.wallpaper.rotateMinutes";
  const list = raw[IMAGES];
  const images = Array.isArray(list) ? list.map(text).filter((x): x is string => x !== null) : [];
  if (list !== undefined && !Array.isArray(list)) warn(IMAGES, `${IMAGES} debe ser una lista de rutas.`);
  const rotate = raw[ROTATE];
  let minutes = 0;
  if (typeof rotate === "number" && Number.isFinite(rotate)) minutes = Math.round(Math.min(MAX_ROTATE_MINUTES, Math.max(0, rotate)));
  else if (rotate !== undefined) warn(ROTATE, `${ROTATE} debe ser un número de minutos (0 = sin rotar).`);

  if (images.length > 0) {
    const index = minutes > 0 ? Math.floor((env.now ?? Date.now()) / (minutes * 60_000)) % images.length : 0;
    const chosen = images[index] ?? images[0]!;
    await resolveImage(IMAGES, chosen, "wallpaper", IMAGE);
  } else {
    const image = text(raw[IMAGE]);
    if (image) await resolveImage(IMAGE, image, "wallpaper");
  }

  // newt.wallpaper.imageLight: imagen alternativa para temas claros.
  const LIGHT = "newt.wallpaper.imageLight";
  const light = text(raw[LIGHT]);
  if (light) await resolveImage(LIGHT, light, "wallpaper-light");

  return { values, assets, warnings };
}
