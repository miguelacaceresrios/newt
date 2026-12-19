// Panel lateral de Newt (icono en la barra de actividades).
// Lo mismo que el menú, pero a la vista: interruptor, skins, presets y deslizadores del
// wallpaper. Al arrastrar un deslizador se ve en vivo (preview) y al soltarlo se guarda.

import * as path from "node:path";
import * as vscode from "vscode";
import { readConfig, updateSetting } from "../config";
import type { Newt } from "../controller";
import { AUTO_SKINS, WALLPAPER_DEFAULTS } from "../skins/settings";
import { applyPreset, clearWallpaper, PRESETS, setLightImage, setRotation, setWallpaper } from "./menu";

/** Ajustes del wallpaper que el panel puede tocar, con sus límites (se revalidan en settings.ts). */
const NUMERIC: Record<string, { min: number; max: number }> = {
  "wallpaper.opacity": { min: 0, max: 1 },
  "wallpaper.blur": { min: 0, max: 40 },
};
const CHOICES: Record<string, readonly string[]> = {
  "wallpaper.size": ["cover", "contain", "auto"],
  "wallpaper.position": ["center", "top", "bottom", "left", "right"],
  "wallpaper.area": ["window", "editor"],
  "wallpaper.style": ["overlay", "translucent"],
};

type Message =
  | { type: "ready" }
  | { type: "toggle" }
  | { type: "skin"; id: string; on: boolean }
  | { type: "preview" | "set"; key: string; value: unknown }
  | { type: "preset"; index: number }
  | { type: "action"; id: string };

export class NewtPanel implements vscode.WebviewViewProvider {
  static readonly viewId = "newt.panel";
  private view: vscode.WebviewView | undefined;

  constructor(private readonly newt: Newt) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true };
    view.webview.html = html(view.webview.cspSource);
    const subs = [
      view.webview.onDidReceiveMessage((m: Message) => void this.handle(m)),
      this.newt.onDidChange(() => void this.post()),
      vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration("newt") && void this.post()),
      view.onDidChangeVisibility(() => view.visible && void this.post()),
    ];
    view.onDidDispose(() => {
      subs.forEach((d) => d.dispose());
      this.view = undefined;
    });
  }

  private async post(): Promise<void> {
    if (!this.view?.visible) return;
    const cfg = readConfig();
    const raw = cfg.raw;
    const { skins } = await this.newt.registry();
    const image = typeof raw["newt.wallpaper.image"] === "string" ? (raw["newt.wallpaper.image"] as string) : "";
    const images = Array.isArray(raw["newt.wallpaper.images"]) ? raw["newt.wallpaper.images"].length : 0;
    const num = (k: string, d: number) => (typeof raw[k] === "number" ? (raw[k] as number) : d);
    const str = (k: string, d: string) => (typeof raw[k] === "string" && raw[k] ? (raw[k] as string) : d);
    void this.view.webview.postMessage({
      type: "state",
      enabled: this.newt.enabled,
      needsReload: this.newt.needsReload,
      skins: [...skins.values()].filter(({ manifest }) => !AUTO_SKINS.has(manifest.id)).map(({ manifest }) => ({
        id: manifest.id,
        name: manifest.name,
        description: manifest.description,
        on: cfg.skins.includes(manifest.id),
      })),
      presets: PRESETS.map((p) => ({ label: p.label.replace(/^\$\([^)]*\)\s*/, ""), detail: p.detail ?? "" })),
      wallpaper: {
        name: images > 1 ? `${images} imágenes que rotan` : image ? path.basename(image) : "",
        opacity: num("newt.wallpaper.opacity", WALLPAPER_DEFAULTS.opacity),
        blur: num("newt.wallpaper.blur", 0),
        size: str("newt.wallpaper.size", "cover"),
        position: str("newt.wallpaper.position", "center"),
        area: str("newt.wallpaper.area", "window"),
        style: str("newt.wallpaper.style", "translucent"),
      },
    });
  }

  /** Normaliza un valor del webview; undefined = no válido. */
  private value(key: string, value: unknown): unknown {
    const n = NUMERIC[key];
    if (n) return typeof value === "number" && Number.isFinite(value) ? Math.min(n.max, Math.max(n.min, value)) : undefined;
    const c = CHOICES[key];
    if (c) return typeof value === "string" && c.includes(value) ? value : undefined;
    return undefined;
  }

  private async handle(m: Message): Promise<void> {
    const newt = this.newt;
    switch (m.type) {
      case "ready":
        break;
      case "toggle":
        await (newt.enabled ? newt.pause() : newt.enable());
        break;
      case "skin": {
        if (typeof m.id !== "string") return;
        if (!(await newt.ensureEnabled())) break;
        const skins = readConfig().skins.filter((s) => s !== m.id);
        if (m.on) skins.push(m.id);
        await updateSetting("skins", skins);
        if (m.on && m.id === "wallpaper" && !readConfig().raw["newt.wallpaper.image"]) await setWallpaper(newt);
        else await newt.apply("preview");
        break;
      }
      case "preview": {
        const v = this.value(m.key, m.value);
        if (v === undefined) return;
        const cfg = readConfig();
        newt.preview({ ...cfg, raw: { ...cfg.raw, [`newt.${m.key}`]: v } });
        return;
      }
      case "set": {
        const v = this.value(m.key, m.value);
        if (v === undefined) return;
        await updateSetting(m.key, v);
        if (newt.enabled) await newt.apply("preview");
        break;
      }
      case "preset": {
        const p = PRESETS[m.index];
        if (p) await applyPreset(newt, p);
        break;
      }
      case "action": {
        const run: Record<string, () => unknown> = {
          wallpaper: () => setWallpaper(newt),
          clear: () => clearWallpaper(newt),
          light: () => setLightImage(newt),
          rotate: () => setRotation(newt),
          reload: () => vscode.commands.executeCommand("workbench.action.reloadWindow"),
          settings: () => vscode.commands.executeCommand("workbench.action.openSettings", "newt."),
          doctor: () => newt.doctor(),
          uninstall: () => newt.uninstall(),
        };
        await run[m.id]?.();
        break;
      }
    }
    await this.post();
  }
}

function html(csp: string): string {
  const nonce = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
  return /* html */ `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${csp} 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  * { box-sizing: border-box; }
  body { padding: 4px 12px 16px; font-size: var(--vscode-font-size); color: var(--vscode-foreground); }
  h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; opacity: .7; margin: 18px 0 8px; font-weight: 600; }
  .row { display: flex; align-items: center; gap: 8px; margin: 6px 0; }
  .grow { flex: 1; min-width: 0; }
  .muted { opacity: .7; font-size: .92em; }
  .ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  button { font: inherit; border: none; border-radius: 4px; padding: 5px 10px; cursor: pointer;
    background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
  button:hover { background: var(--vscode-button-secondaryHoverBackground); }
  button.primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); width: 100%; padding: 7px; }
  button.primary:hover { background: var(--vscode-button-hoverBackground); }
  button.link { background: none; color: var(--vscode-textLink-foreground); padding: 2px 0; text-align: left; }
  button.link:hover { text-decoration: underline; background: none; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chips button { padding: 3px 9px; border-radius: 10px; }
  .chips button.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  label.skin { display: flex; gap: 8px; align-items: flex-start; padding: 5px 0; cursor: pointer; }
  label.skin input { margin-top: 2px; }
  input[type=range] { width: 100%; accent-color: var(--vscode-button-background); }
  .val { min-width: 42px; text-align: right; font-variant-numeric: tabular-nums; }
  select { font: inherit; padding: 3px; color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background);
    border: 1px solid var(--vscode-dropdown-border); border-radius: 3px; }
  .banner { background: var(--vscode-inputValidation-infoBackground); border: 1px solid var(--vscode-inputValidation-infoBorder);
    padding: 8px; border-radius: 4px; margin: 8px 0; }
  .presets { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .hidden { display: none !important; }
  .dim { opacity: .45; pointer-events: none; }
</style></head>
<body>
  <div id="reload" class="banner hidden">
    Recarga la ventana para ver los cambios.
    <div class="row"><button class="primary" data-action="reload">Recargar ventana</button></div>
  </div>
  <div class="row"><button id="toggle" class="primary"></button></div>

  <h3>Presets</h3>
  <div id="presets" class="presets"></div>

  <h3>Skins</h3>
  <div id="skins"></div>

  <div id="wp">
    <h3>Wallpaper</h3>
    <div class="row">
      <span id="wpName" class="grow ellipsis muted"></span>
      <button data-action="wallpaper" id="wpPick">Elegir…</button>
    </div>
    <div id="wpControls">
      <div class="row"><span class="grow">Estilo</span>
        <div class="chips" id="style"><button data-style="overlay" title="La imagen, tenue, por encima de todo">Velo</button><button data-style="translucent" title="La imagen detrás; los paneles dejan verla">Translúcido</button></div>
      </div>
      <div class="row"><span class="grow">Intensidad</span><span id="opacityVal" class="val"></span></div>
      <input type="range" id="opacity" min="0" max="100" step="1">
      <div class="chips" id="opacityChips">
        <button data-op="0.06">Sutil</button><button data-op="0.12">Suave</button>
        <button data-op="0.2">Media</button><button data-op="0.35">Intensa</button>
      </div>
      <div class="row" style="margin-top:12px"><span class="grow">Desenfoque</span><span id="blurVal" class="val"></span></div>
      <input type="range" id="blur" min="0" max="40" step="1">

      <div class="row" style="margin-top:12px"><span class="grow">Dónde</span>
        <div class="chips" id="area"><button data-area="window">Ventana</button><button data-area="editor">Editor</button></div>
      </div>
      <div class="row"><span class="grow">Ajuste</span>
        <select data-key="wallpaper.size">
          <option value="cover">Cubrir</option><option value="contain">Completa</option><option value="auto">Original</option>
        </select>
      </div>
      <div class="row"><span class="grow">Posición</span>
        <select data-key="wallpaper.position">
          <option value="center">Centro</option><option value="top">Arriba</option><option value="bottom">Abajo</option>
          <option value="left">Izquierda</option><option value="right">Derecha</option>
        </select>
      </div>
      <button class="link" data-action="light">Imagen para tema claro…</button><br>
      <button class="link" data-action="rotate">Rotar varias imágenes…</button><br>
      <button class="link" data-action="clear">Quitar wallpaper</button>
    </div>
  </div>

  <h3>Más</h3>
  <button class="link" data-action="settings">Todos los ajustes</button><br>
  <button class="link" data-action="doctor">Diagnóstico</button><br>
  <button class="link" data-action="uninstall">Desinstalar y restaurar VSCode</button>

<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const $ = (id) => document.getElementById(id);
  const send = (m) => vscode.postMessage(m);
  let state;
  let dragging = false;

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.action) send({ type: "action", id: b.dataset.action });
    if (b.dataset.op) send({ type: "set", key: "wallpaper.opacity", value: Number(b.dataset.op) });
    if (b.dataset.style) send({ type: "set", key: "wallpaper.style", value: b.dataset.style });
    if (b.dataset.area) send({ type: "set", key: "wallpaper.area", value: b.dataset.area });
    if (b.dataset.preset) send({ type: "preset", index: Number(b.dataset.preset) });
  });
  $("toggle").onclick = () => send({ type: "toggle" });
  document.querySelectorAll("select[data-key]").forEach((s) =>
    s.addEventListener("change", () => send({ type: "set", key: s.dataset.key, value: s.value })));

  // Deslizadores: vista previa mientras se arrastra (como mucho cada 120 ms), guardar al soltar.
  function slider(id, key, toValue, label) {
    const el = $(id);
    let last = 0, timer;
    el.addEventListener("input", () => {
      dragging = true;
      $(id + "Val").textContent = label(toValue(el.value));
      clearTimeout(timer);
      const wait = Math.max(0, 120 - (Date.now() - last));
      timer = setTimeout(() => { last = Date.now(); send({ type: "preview", key, value: toValue(el.value) }); }, wait);
    });
    el.addEventListener("change", () => {
      clearTimeout(timer);
      dragging = false;
      send({ type: "set", key, value: toValue(el.value) });
    });
  }
  slider("opacity", "wallpaper.opacity", (v) => Number(v) / 100, (v) => Math.round(v * 100) + "%");
  slider("blur", "wallpaper.blur", (v) => Number(v), (v) => v + " px");

  window.addEventListener("message", ({ data }) => {
    if (data.type !== "state") return;
    state = data;
    $("reload").classList.toggle("hidden", !(data.enabled && data.needsReload));
    $("toggle").textContent = data.enabled ? "Pausar Newt" : "Activar Newt";
    $("toggle").className = data.enabled ? "" : "primary";
    $("toggle").style.width = "100%";

    $("presets").innerHTML = "";
    data.presets.forEach((p, i) => {
      const b = document.createElement("button");
      b.dataset.preset = i;
      b.title = p.detail;
      b.textContent = p.label;
      $("presets").appendChild(b);
    });

    $("skins").innerHTML = "";
    for (const s of data.skins) {
      const l = document.createElement("label");
      l.className = "skin";
      l.title = s.description;
      const c = document.createElement("input");
      c.type = "checkbox";
      c.checked = s.on;
      c.onchange = () => send({ type: "skin", id: s.id, on: c.checked });
      const t = document.createElement("span");
      t.textContent = s.name;
      l.append(c, t);
      $("skins").appendChild(l);
    }

    const w = data.wallpaper;
    $("wpName").textContent = w.name || "Sin imagen";
    $("wpPick").textContent = w.name ? "Cambiar…" : "Elegir…";
    $("wpControls").classList.toggle("hidden", !w.name);
    if (!dragging) {
      $("opacity").value = Math.round(w.opacity * 100);
      $("blur").value = w.blur;
    }
    $("opacityVal").textContent = Math.round(w.opacity * 100) + "%";
    $("blurVal").textContent = w.blur + " px";
    document.querySelectorAll("#opacityChips button").forEach((b) =>
      b.classList.toggle("on", Math.abs(Number(b.dataset.op) - w.opacity) < 0.001));
    document.querySelectorAll("#style button").forEach((b) => b.classList.toggle("on", b.dataset.style === w.style));
    document.querySelectorAll("#area button").forEach((b) => b.classList.toggle("on", b.dataset.area === w.area));
    document.querySelector('select[data-key="wallpaper.size"]').value = w.size;
    document.querySelector('select[data-key="wallpaper.position"]').value = w.position;
  });
  send({ type: "ready" });
</script>
</body></html>`;
}
