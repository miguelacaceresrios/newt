// Errores de dominio de newt-core. El código permite a la capa de UI (src/ui/errors.ts)
// mostrar un mensaje útil con acciones concretas en lugar de un stack trace.

export type NewtErrorCode =
  | "NOT_FOUND" //      no se encontró workbench.html en esta instalación
  | "NO_PERMISSION" //  la instalación no es escribible (system install)
  | "MALFORMED" //      workbench.html con un formato inesperado
  | "BUSY"; //          otra ventana está aplicando Newt en este momento

export class NewtError extends Error {
  constructor(
    readonly code: NewtErrorCode,
    message: string,
    /** Ruta implicada, para ofrecer "Abrir carpeta" / "Copiar ruta". */
    readonly path?: string | undefined,
  ) {
    super(message);
    this.name = "NewtError";
  }
}

export function errnoCode(err: unknown): string {
  return (err as NodeJS.ErrnoException | undefined)?.code ?? "";
}

export function isPermissionError(err: unknown): boolean {
  const code = errnoCode(err);
  return code === "EACCES" || code === "EPERM" || code === "EROFS";
}

/** Instalaciones que el sistema monta en solo lectura: dar permisos no sirve. */
export function readOnlyPackage(p: string): string | null {
  const unix = p.replace(/\\/g, "/");
  if (unix.startsWith("/snap/")) return "Snap";
  if (unix.startsWith("/app/") || unix.includes("/flatpak/")) return "Flatpak";
  return null;
}
