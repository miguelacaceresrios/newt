// Informe "Newt: Diagnóstico" en Markdown: cada comprobación con su estado y, si algo
// falla, qué hacer. Pensado para que el usuario lo entienda y para pegarlo en un issue.

import type { NewtConfig } from "../config";
import type { Inspection } from "../core/installer";
import { LOADER_FORMAT } from "../core/patcher";
import type { InstallPaths } from "../core/workbench";
import type { NewtState } from "./statusBar";

export interface DoctorInput {
  newtVersion: string;
  vscodeVersion: string;
  appRoot: string;
  paths: InstallPaths | undefined;
  pathsError: string | undefined;
  inspection: Inspection | undefined;
  enabled: boolean;
  state: NewtState;
  /** Hash del CSS que debería haber en newt-skins.css según la config. */
  desiredHash: string | undefined;
  config: NewtConfig;
  available: string[];
  active: string[];
  problems: string[];
}

const OK = "✅";
const WARN = "⚠️";
const BAD = "❌";
const INFO = "ℹ️";

const STATE_LABEL: Record<NewtState, string> = {
  active: "activo",
  disabled: "en pausa",
  pending: "cambios pendientes de recargar",
  error: "con error",
};

export function buildReport(i: DoctorInput): string {
  const out: string[] = [];
  const line = (icon: string, text: string, hint?: string) => {
    out.push(`- ${icon} ${text}`);
    if (hint) out.push(`  - ${hint}`);
  };

  out.push(`# Diagnóstico de Newt`, ``);
  out.push(`Newt ${i.newtVersion} · VSCode ${i.vscodeVersion} · ${process.platform} · ${new Date().toISOString()}`, ``);

  out.push(`## Instalación de VSCode`, ``);
  if (!i.paths || !i.inspection) {
    line(BAD, `No se pudo localizar workbench.html: ${i.pathsError ?? "error desconocido"}`, `appRoot: \`${i.appRoot}\``);
  } else {
    const ins = i.inspection;
    line(OK, `workbench.html: \`${i.paths.workbenchHtml}\``);
    line(INFO, `Build: ${ins.product.name || "VSCode"} ${ins.product.version} (${ins.product.commit.slice(0, 10) || "sin commit"})`);
    if (ins.writable) line(OK, "La instalación es escribible");
    else
      line(
        BAD,
        "La instalación NO es escribible",
        "VSCode está instalado para todos los usuarios. Instálalo en modo usuario o da permiso de escritura a la carpeta.",
      );

    out.push(``, `## Estado de Newt`, ``);
    line(i.enabled ? OK : INFO, `Newt está ${STATE_LABEL[i.state]}`);
    if (!ins.block) line(INFO, "No hay cargador de Newt en workbench.html");
    else if (ins.block.version !== LOADER_FORMAT)
      line(WARN, "workbench.html tiene un cargador de una versión anterior de Newt", "Usa «Newt: Reaplicar skins» y recarga la ventana.");
    else line(OK, `Cargador de Newt presente (formato ${ins.block.version})`);
    if (ins.block && i.enabled && i.desiredHash && ins.cssHash !== i.desiredHash)
      line(WARN, "Lo aplicado no coincide con tu configuración actual", "Usa «Newt: Reaplicar skins».");
    else if (ins.cssHash) line(OK, `Skins aplicadas (newt-skins.css ${ins.cssHash})`);

    if (ins.checksum === "ok") line(OK, "Checksum de workbench.html correcto (sin aviso de instalación corrupta)");
    else if (ins.checksum === "absent") line(INFO, "product.json no tiene checksum para workbench.html (normal en algunos forks)");
    else
      line(
        WARN,
        "Checksum de workbench.html desactualizado: VSCode mostrará «instalación corrupta»",
        i.config.fixChecksums
          ? "Usa «Newt: Reaplicar skins» para corregirlo."
          : "Activa `newt.fixChecksums` y reaplica, o ignora el aviso desde la propia notificación de VSCode.",
      );

    const backupText = { valid: "Backup válido para esta versión de VSCode", stale: "Backup de otra versión de VSCode (se rehará al aplicar)", none: "Sin backup (se crea al aplicar por primera vez)" };
    line(ins.backup === "valid" ? OK : INFO, backupText[ins.backup]);

    if (ins.foreignChanges.length > 0)
      line(
        WARN,
        `workbench.html tiene cambios de otra herramienta: ${ins.foreignChanges.join("; ")}`,
        "Puede ser otra extensión de personalización (Custom CSS Loader, Background…). Newt solo toca su propio bloque, pero los estilos pueden chocar.",
      );
    if (ins.extraFiles.length > 0)
      line(INFO, `Archivos ajenos junto a workbench.html: ${ins.extraFiles.map((f) => `\`${f}\``).join(", ")}`, "Suelen ser backups de otras extensiones de personalización.");
  }

  out.push(``, `## Skins`, ``);
  line(INFO, `Disponibles: ${i.available.join(", ") || "ninguna"}`);
  line(i.active.length > 0 ? OK : INFO, `Activas: ${i.active.join(", ") || "ninguna"}`);
  for (const p of i.problems) line(WARN, p);

  out.push(``, `## Ajustes`, ``, "```json");
  out.push(
    JSON.stringify(
      {
        "newt.skins": i.config.skins,
        "newt.autoReinject": i.config.autoReinject,
        "newt.fixChecksums": i.config.fixChecksums,
        ...i.config.raw,
      },
      null,
      2,
    ),
  );
  out.push("```", ``);
  return out.join("\n");
}
