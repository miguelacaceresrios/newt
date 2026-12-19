// Controlador de Newt: une config, skins y newt-core, y decide qué ve el usuario
// (status bar, avisos de recarga, errores). Todas las escrituras pasan por una cola para
// que nunca haya dos operaciones a la vez en la misma ventana.

import { promises as fs } from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { readConfig, type NewtConfig } from "./config";
import type { Asset } from "./core/assets";
import { readText } from "./core/fsutil";
import { applyPatch, currentBlockHash, inspect, removePatch, type Inspection } from "./core/installer";
import { hashCss, LOADER_HASH } from "./core/patcher";
import { addRecord, removeRecord } from "./core/records";
import { watchWorkbench } from "./core/watcher";
import { parseProductInfo, resolvePaths, type InstallPaths } from "./core/workbench";
import { compose } from "./skins/compose";
import { loadSkins, type Registry } from "./skins/registry";
import { resolveSettings, rotationMinutes, skinOrder } from "./skins/settings";
import { buildReport } from "./ui/doctor";
import { showError } from "./ui/errors";
import { StatusBar, type NewtState } from "./ui/statusBar";
import { log } from "./util/log";

const KEY_ENABLED = "newt.enabled";
const KEY_CONSENTED = "newt.consented";
const KEY_ONBOARDED = "newt.onboarded";
const KEY_COMMIT = "newt.lastCommit";

/**
 * VSCode lee product.json al arrancar, no al recargar una ventana: hasta que se cierra del todo
 * compara workbench.html con el checksum viejo y puede avisar de "instalación corrupta" (D-012).
 */
const RESTART_HINT =
  " Si VSCode dice que la instalación está corrupta, ciérralo del todo y vuelve a abrirlo: el aviso desaparece.";

/** Quién pide aplicar: cambia qué avisos se muestran. */
type Trigger = "user" | "config" | "startup" | "preview" | "rotate";
const SILENT: ReadonlySet<Trigger> = new Set(["preview", "rotate"]);

interface Build {
  css: string;
  assets: Asset[];
  active: string[];
  warnings: string[];
}

/** "?" = no se sabe qué cargó esta ventana (el archivo cambió mientras arrancaba). */
type LoadedHash = string | null | "?";

export class Newt implements vscode.Disposable {
  readonly version: string;
  private readonly statusBar = new StatusBar();
  private readonly disposables: vscode.Disposable[] = [this.statusBar];
  private queue: Promise<unknown> = Promise.resolve();
  private paths: InstallPaths | undefined;
  private loadedHash: LoadedHash = null;
  private diskHash: string | null = null;
  private lastError: string | undefined;
  private activeSkins: string[] = [];
  private lastWarnings = "";
  private prompting = false;
  private configTimer: NodeJS.Timeout | undefined;
  private rotateTimer: NodeJS.Timeout | undefined;
  private readonly changed = new vscode.EventEmitter<void>();
  /** Cambió algo visible (estado, skins activas, error): lo usa el panel lateral. */
  readonly onDidChange = this.changed.event;

  constructor(private readonly ctx: vscode.ExtensionContext) {
    this.version = String(ctx.extension.packageJSON.version ?? "0.0.0");
    this.disposables.push(this.changed, vscode.workspace.onDidChangeConfiguration((e) => this.onConfigChange(e)));
  }

  // ─── Estado ───────────────────────────────────────────────────────────────

  get enabled(): boolean {
    return this.ctx.globalState.get<boolean>(KEY_ENABLED, false);
  }

  /** Esta ventana muestra algo distinto de lo que hay en disco → hay que recargar. */
  get needsReload(): boolean {
    return this.loadedHash !== this.diskHash;
  }

  get state(): NewtState {
    if (this.lastError) return "error";
    if (this.needsReload) return "pending";
    return this.enabled ? "active" : "disabled";
  }

  private render(): void {
    const cfg = readConfig();
    this.statusBar.update({
      visible: cfg.showStatusBar,
      state: this.state,
      skins: this.activeSkins,
      error: this.lastError,
    });
    // Claves de contexto: completan pasos de la guía y muestran/ocultan comandos.
    const image = cfg.raw["newt.wallpaper.image"];
    const images = cfg.raw["newt.wallpaper.images"];
    this.setContext("newt.enabled", this.enabled);
    this.setContext("newt.needsReload", this.needsReload);
    this.setContext("newt.hasWallpaper", (typeof image === "string" && image.trim() !== "") || (Array.isArray(images) && images.length > 0));
    this.changed.fire();
  }

  private readonly contextCache = new Map<string, boolean>();
  private setContext(key: string, value: boolean): void {
    if (this.contextCache.get(key) === value) return;
    this.contextCache.set(key, value);
    void vscode.commands.executeCommand("setContext", key, value);
  }

  // ─── Arranque ─────────────────────────────────────────────────────────────

  async start(): Promise<void> {
    // El renderer de esta ventana cargó workbench.html antes de que arrancara el host de
    // extensiones: si el archivo es más nuevo, esta ventana no muestra lo que hay en disco.
    const hostStart = Date.now() - process.uptime() * 1000;
    try {
      const paths = await this.requirePaths();
      const stat = await fs.stat(paths.workbenchHtml);
      this.diskHash = await currentBlockHash(paths);
      this.loadedHash = stat.mtimeMs > hostStart ? "?" : this.diskHash;
      this.disposables.push(watchWorkbench(paths.workbenchHtml, () => void this.refreshDiskHash()));
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      log.error(this.lastError);
    }
    this.render();

    if (!this.ctx.globalState.get<boolean>(KEY_ONBOARDED, false)) {
      void this.onboarding();
      return;
    }
    if (this.enabled && !this.lastError) {
      await this.startupCheck();
      void this.foreignPatchNotice();
    }
  }

  private async onboarding(): Promise<void> {
    await this.ctx.globalState.update(KEY_ONBOARDED, true);
    const pick = await vscode.window.showInformationMessage(
      "¡Newt está listo! Personaliza VSCode con wallpaper y skins. Para hacerlo modifica un archivo interno " +
        "de VSCode, siempre con backup y reversible con un clic.",
      "Empezar",
      "Ver guía",
    );
    if (pick === "Empezar") {
      await this.ctx.globalState.update(KEY_CONSENTED, true);
      await vscode.commands.executeCommand("newt.install");
    } else if (pick === "Ver guía") {
      await this.openGuide();
    }
  }

  openGuide(): Thenable<unknown> {
    return vscode.commands.executeCommand("workbench.action.openWalkthrough", `${this.ctx.extension.id}#welcome`, false);
  }

  /** Una vez por versión de VSCode: si otra herramienta también modifica workbench.html, avisar. */
  private async foreignPatchNotice(): Promise<void> {
    try {
      const ins = await inspect(await this.requirePaths());
      const key = `newt.foreignNotice.${ins.product.commit}`;
      if (ins.foreignChanges.length === 0 || this.ctx.globalState.get<boolean>(key)) return;
      await this.ctx.globalState.update(key, true);
      const pick = await vscode.window.showInformationMessage(
        "Otra extensión también modifica la interfaz de VSCode. Newt convive con ella, pero si ves estilos " +
          "raros prueba a pausar una de las dos.",
        "Diagnóstico",
      );
      if (pick) await this.doctor();
    } catch {
      // diagnóstico opcional: nunca debe molestar si falla
    }
  }

  /** Al abrir VSCode: si lo inyectado no coincide con la config (update de VSCode), reaplicar. */
  private async startupCheck(): Promise<void> {
    const paths = await this.requirePaths();
    const commit = parseProductInfo(await readText(paths.productJson)).commit;
    const previous = this.ctx.globalState.get<string>(KEY_COMMIT);
    const updated = previous !== undefined && previous !== commit;

    if (readConfig().autoReinject) {
      await this.apply("startup", updated);
      return;
    }
    const build = await this.build(readConfig());
    this.activeSkins = build.active;
    this.render();
    const ins = await inspect(paths);
    const wantsLoader = build.css !== "" || ins.block !== null;
    const outdated = wantsLoader && (ins.block?.hash !== LOADER_HASH || ins.cssHash !== hashCss(build.css));
    if (outdated) {
      const pick = await vscode.window.showWarningMessage(
        updated
          ? "VSCode se actualizó y tus skins de Newt ya no están aplicadas."
          : "Tus skins de Newt no coinciden con lo que hay aplicado.",
        "Reaplicar",
      );
      if (pick) await this.apply("user");
    }
  }

  // ─── Operaciones ──────────────────────────────────────────────────────────

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  apply(trigger: Trigger, updated = false, cfg?: NewtConfig): Promise<void> {
    return this.enqueue(() => this.doApply(trigger, updated, cfg));
  }

  /**
   * Muestra al instante una configuración sin guardarla (vista previa en los selectores).
   * Devuelve false si esta ventana no puede verlo en vivo (Newt sin activar o pendiente de recargar).
   */
  preview(cfg: NewtConfig): boolean {
    if (!this.enabled || this.diskHash !== LOADER_HASH || this.needsReload) return false;
    void this.apply("preview", false, cfg);
    return true;
  }

  private runtimeSource: string | undefined;
  private async runtime(): Promise<string> {
    this.runtimeSource ??= await fs.readFile(path.join(this.ctx.extensionPath, "runtime", "newt-runtime.js"), "utf8");
    return this.runtimeSource;
  }

  private async doApply(trigger: Trigger, updated: boolean, override?: NewtConfig): Promise<void> {
    try {
      const paths = await this.requirePaths();
      const cfg = override ?? readConfig();
      // En pausa el cargador se queda con un CSS vacío: reanudar es instantáneo.
      const build = this.enabled ? await this.build(cfg) : { css: "", assets: [], active: [], warnings: [] };
      const outcome = await applyPatch(paths, {
        css: build.css,
        assets: build.assets,
        fixChecksums: cfg.fixChecksums,
        runtime: await this.runtime(),
      });
      log.info(`aplicado (${trigger}): ${outcome.changed ? "cambios escritos" : "sin cambios"} · skins: ${build.active.join(", ") || "ninguna"}`);
      this.scheduleRotation(cfg);
      await addRecord(paths.appRoot).catch((err: unknown) => log.warn(`no se pudo registrar la instalación: ${String(err)}`));
      await this.ctx.globalState.update(KEY_COMMIT, parseProductInfo(await readText(paths.productJson)).commit);

      this.lastError = undefined;
      if (!SILENT.has(trigger) || trigger === "rotate") this.activeSkins = build.active;
      this.diskHash = await currentBlockHash(paths);
      this.render();
      if (SILENT.has(trigger)) return;
      this.reportWarnings(build.warnings);

      if (this.needsReload) {
        if (outcome.changed || trigger !== "config") {
          const hint = outcome.htmlChanged && cfg.fixChecksums ? RESTART_HINT : "";
          void this.promptReload(this.reloadMessage(trigger, updated, outcome.changed) + hint);
        }
      } else if (outcome.cssChanged && trigger !== "startup") {
        vscode.window.setStatusBarMessage("$(check) Newt: aplicado al instante", 3000);
      } else if (trigger === "user") {
        vscode.window.setStatusBarMessage("$(check) Newt: todo está aplicado", 3000);
      }
    } catch (err) {
      if (trigger === "rotate") return void log.warn(`rotación del wallpaper: ${String(err)}`);
      this.lastError = err instanceof Error ? err.message : String(err);
      this.render();
      void showError(err, () => this.apply("user"));
    }
  }

  /** Si el wallpaper rota, programa el siguiente cambio justo en el borde del intervalo. */
  private scheduleRotation(cfg: NewtConfig): void {
    clearTimeout(this.rotateTimer);
    const minutes = this.enabled ? rotationMinutes(cfg.raw) : 0;
    if (minutes <= 0) return;
    const period = minutes * 60_000;
    const wait = period - (Date.now() % period) + 500;
    this.rotateTimer = setTimeout(() => void this.apply("rotate"), wait);
  }

  private reloadMessage(trigger: Trigger, updated: boolean, changed: boolean): string {
    if (trigger !== "startup") return "Listo. Recarga la ventana para ver los cambios.";
    if (!changed) return "Newt se aplicó desde otra ventana. Recarga esta para verlo.";
    return updated
      ? "VSCode se actualizó y Newt volvió a aplicar tus skins. Recarga la ventana para verlas."
      : "Newt actualizó tus skins. Recarga la ventana para verlas.";
  }

  /** Activa Newt (pide consentimiento la primera vez). Si no hay skins, abre el selector. */
  async enable(): Promise<void> {
    if (!(await this.ensureEnabled())) return;
    if (readConfig().skins.length === 0) {
      await vscode.commands.executeCommand("newt.chooseSkins");
      return;
    }
    await this.apply("user");
  }

  /** Devuelve false si el usuario no da su consentimiento. */
  async ensureEnabled(): Promise<boolean> {
    if (this.enabled) return true;
    if (!this.ctx.globalState.get<boolean>(KEY_CONSENTED, false)) {
      const pick = await vscode.window.showInformationMessage(
        "Newt va a modificar un archivo interno de VSCode (workbench.html) para aplicar tus skins.",
        {
          modal: true,
          detail:
            "Antes guarda un backup. Puedes revertirlo cuando quieras con «Newt: Pausar» o «Newt: Desinstalar». " +
            "Para ver los cambios hará falta recargar la ventana.",
        },
        "Activar",
      );
      if (pick !== "Activar") return false;
      await this.ctx.globalState.update(KEY_CONSENTED, true);
    }
    await this.ctx.globalState.update(KEY_ENABLED, true);
    this.render();
    return true;
  }

  pause(): Promise<void> {
    return this.enqueue(async () => {
      try {
        const paths = await this.requirePaths();
        await this.ctx.globalState.update(KEY_ENABLED, false);
        // Se vacía el CSS y se deja el cargador: pausar y reanudar se ven al instante, sin
        // tocar workbench.html. «Desinstalar» es lo que devuelve VSCode a su estado original.
        const outcome = await applyPatch(paths, { css: "", assets: [], fixChecksums: readConfig().fixChecksums, runtime: await this.runtime() });
        clearTimeout(this.rotateTimer);
        this.diskHash = await currentBlockHash(paths);
        this.lastError = undefined;
        this.activeSkins = [];
        this.render();
        if (this.needsReload && outcome.changed) void this.promptReload("Newt en pausa. Recarga la ventana para volver al aspecto original.");
        else vscode.window.setStatusBarMessage("$(debug-pause) Newt en pausa", 3000);
      } catch (err) {
        void showError(err, () => this.pause());
      }
    });
  }

  async uninstall(): Promise<void> {
    const pick = await vscode.window.showWarningMessage(
      "¿Quitar Newt de VSCode?",
      {
        modal: true,
        detail: "Se quitan las skins, se restauran los archivos originales de VSCode y se borran los backups. Tus ajustes newt.* se conservan.",
      },
      "Quitar y restaurar",
    );
    if (pick !== "Quitar y restaurar") return;
    await this.enqueue(async () => {
      try {
        const paths = await this.requirePaths();
        await removePatch(paths, { deleteBackups: true });
        await removeRecord(paths.appRoot).catch(() => undefined);
        await this.ctx.globalState.update(KEY_ENABLED, false);
        clearTimeout(this.rotateTimer);
        this.diskHash = null;
        this.lastError = undefined;
        this.activeSkins = [];
        this.render();
        void this.promptReload(
          "VSCode quedó restaurado. Recarga la ventana para terminar; después puedes desinstalar la extensión si quieres." + RESTART_HINT,
          !this.needsReload,
        );
      } catch (err) {
        void showError(err, () => this.uninstall());
      }
    });
  }

  // ─── Diagnóstico ──────────────────────────────────────────────────────────

  async doctor(): Promise<void> {
    const cfg = readConfig();
    let paths: InstallPaths | undefined;
    let pathsError: string | undefined;
    let inspection: Inspection | undefined;
    try {
      paths = await this.requirePaths();
      inspection = await inspect(paths);
    } catch (err) {
      pathsError = err instanceof Error ? err.message : String(err);
    }
    const registry = await this.registry();
    const build = await this.build(cfg).catch(() => undefined);

    const report = buildReport({
      newtVersion: this.version,
      vscodeVersion: vscode.version,
      appRoot: vscode.env.appRoot,
      paths,
      pathsError,
      inspection,
      enabled: this.enabled,
      state: this.state,
      desiredHash: build ? hashCss(build.css) : undefined,
      config: cfg,
      available: [...registry.skins.keys()],
      active: build?.active ?? [],
      problems: [...registry.problems, ...(build?.warnings ?? [])],
    });
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: report });
    await vscode.window.showTextDocument(doc, { preview: true });
    const pick = await vscode.window.showInformationMessage("Diagnóstico de Newt listo.", "Copiar informe");
    if (pick) await vscode.env.clipboard.writeText(report);
  }

  // ─── Internos ─────────────────────────────────────────────────────────────

  async registry(): Promise<Registry> {
    return loadSkins(path.join(this.ctx.extensionPath, "skins"));
  }

  private async requirePaths(): Promise<InstallPaths> {
    this.paths ??= await resolvePaths(vscode.env.appRoot);
    return this.paths;
  }

  private async build(cfg: NewtConfig): Promise<Build> {
    const registry = await this.registry();
    const settings = await resolveSettings(cfg.raw, {
      homeDir: os.homedir(),
      now: Date.now(),
      stat: (p) => fs.stat(p).then((s) => (s.isFile() ? { size: s.size, mtimeMs: s.mtimeMs } : null), () => null),
    });
    const composed = await compose({
      order: skinOrder(cfg.skins, cfg.raw),
      skins: registry.skins,
      values: settings.values,
      readFile: (p) => fs.readFile(p, "utf8"),
    });
    // Solo cuentan los assets y avisos de settings que usa alguna skin activa.
    const used = new Set(composed.active.flatMap((id) => registry.skins.get(id)?.manifest.settings ?? []));
    const hints: string[] = [];
    const image = cfg.raw["newt.wallpaper.image"];
    const images = cfg.raw["newt.wallpaper.images"];
    const hasImage = (typeof image === "string" && image.trim() !== "") || (Array.isArray(images) && images.length > 0);
    if (hasImage && !composed.active.includes("wallpaper")) {
      hints.push("Tienes una imagen de wallpaper pero la skin «Wallpaper» no está activa (Newt: Elegir skins…).");
    }
    return {
      css: composed.css,
      assets: settings.assets.filter((a) => used.has(a.setting)).map(({ source, name }) => ({ source, name })),
      active: composed.active,
      warnings: [
        ...registry.problems,
        ...composed.warnings,
        ...settings.warnings.filter((w) => used.has(w.setting)).map((w) => w.message),
        ...hints,
      ],
    };
  }

  private reportWarnings(warnings: string[]): void {
    const key = warnings.join("\n");
    if (key === this.lastWarnings) return;
    this.lastWarnings = key;
    if (warnings.length === 0) return;
    for (const w of warnings) log.warn(w);
    const more = warnings.length > 1 ? ` (y ${warnings.length - 1} aviso(s) más)` : "";
    void vscode.window.showWarningMessage(`Newt: ${warnings[0]}${more}`, "Ver detalles").then((pick) => {
      if (pick) log.show();
    });
  }

  private async promptReload(message: string, plain = false): Promise<void> {
    if (this.prompting) return; // la status bar ya indica "Recargar"; no se apilan avisos
    this.prompting = true;
    try {
      if (plain) {
        await vscode.window.showInformationMessage(message);
        return;
      }
      const pick = await vscode.window.showInformationMessage(message, "Recargar ahora");
      if (pick) await vscode.commands.executeCommand("workbench.action.reloadWindow");
    } finally {
      this.prompting = false;
    }
  }

  private async refreshDiskHash(): Promise<void> {
    if (!this.paths) return;
    try {
      this.diskHash = await currentBlockHash(this.paths);
      this.render();
    } catch {
      // archivo reemplazándose en este instante: el siguiente evento lo corrige
    }
  }

  private onConfigChange(e: vscode.ConfigurationChangeEvent): void {
    if (!e.affectsConfiguration("newt")) return;
    this.render();
    const relevant =
      e.affectsConfiguration("newt.skins") ||
      e.affectsConfiguration("newt.wallpaper") ||
      e.affectsConfiguration("newt.fixChecksums");
    // Solo la ventana con foco aplica: evita que todas escriban a la vez. Las demás se
    // enteran por el watcher y muestran "Recargar" en la status bar.
    if (!relevant || !this.enabled || !vscode.window.state.focused) return;
    clearTimeout(this.configTimer);
    this.configTimer = setTimeout(() => void this.apply("config"), 600);
  }

  dispose(): void {
    clearTimeout(this.configTimer);
    clearTimeout(this.rotateTimer);
    for (const d of this.disposables) d.dispose();
  }
}
