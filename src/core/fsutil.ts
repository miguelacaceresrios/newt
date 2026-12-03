// Utilidades de disco para newt-core: escritura atómica, borrado tolerante y un lock
// entre ventanas (varias ventanas de VSCode pueden intentar reinyectar a la vez).

import { promises as fs } from "node:fs";
import * as path from "node:path";
import { NewtError, errnoCode, isPermissionError } from "./errors";
import { trace } from "./trace";

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export function readText(p: string): Promise<string> {
  return fs.readFile(p, "utf8");
}

export function wrapWriteError(err: unknown, target: string): Error {
  if (isPermissionError(err)) {
    return new NewtError("NO_PERMISSION", `Sin permiso de escritura en ${path.dirname(target)}`, target);
  }
  return err instanceof Error ? err : new Error(String(err));
}

// En Windows el rename puede fallar un instante si otro proceso (antivirus, indexador)
// tiene el archivo abierto: se reintenta con espera creciente.
const RETRYABLE = new Set(["EPERM", "EBUSY", "EACCES"]);

/** Escribe en `<target>.newt-tmp` y renombra: nunca deja el archivo a medio escribir. */
export async function atomicWrite(target: string, data: string | Buffer): Promise<void> {
  const tmp = `${target}.newt-tmp`;
  try {
    await fs.writeFile(tmp, data);
  } catch (err) {
    throw wrapWriteError(err, target);
  }
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(tmp, target);
      trace(`escrito ${target}`);
      return;
    } catch (err) {
      if (attempt < 5 && RETRYABLE.has(errnoCode(err))) {
        await delay(100 * (attempt + 1));
        continue;
      }
      await fs.rm(tmp, { force: true }).catch(() => undefined);
      throw wrapWriteError(err, target);
    }
  }
}

export async function copyFile(source: string, target: string): Promise<void> {
  try {
    await fs.copyFile(source, target);
    trace(`copiado ${source} → ${target}`);
  } catch (err) {
    throw wrapWriteError(err, target);
  }
}

/** Borra un archivo; devuelve false si no existía. */
export async function removeFile(p: string): Promise<boolean> {
  try {
    await fs.unlink(p);
    trace(`borrado ${p}`);
    return true;
  } catch (err) {
    if (errnoCode(err) === "ENOENT") return false;
    throw wrapWriteError(err, p);
  }
}

/** Comprueba escritura real creando un archivo de prueba (fs.access no ve ACLs en Windows). */
export async function isWritableDir(dir: string): Promise<boolean> {
  const probe = path.join(dir, `newt-probe-${process.pid}.tmp`);
  try {
    await fs.writeFile(probe, "");
    await fs.rm(probe, { force: true });
    return true;
  } catch {
    return false;
  }
}

const LOCK_NAME = "newt.lock";
const LOCK_STALE_MS = 15_000;
const LOCK_ATTEMPTS = 20;

/** Ejecuta `fn` con un lock de archivo en `dir`. Lanza BUSY si no lo consigue en ~3 s. */
export async function withLock<T>(dir: string, fn: () => Promise<T>): Promise<T> {
  const lock = path.join(dir, LOCK_NAME);
  await acquire(lock);
  try {
    return await fn();
  } finally {
    await fs.rm(lock, { force: true }).catch(() => undefined);
  }
}

async function acquire(lock: string): Promise<void> {
  for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt++) {
    try {
      const handle = await fs.open(lock, "wx");
      await handle.writeFile(String(process.pid));
      await handle.close();
      return;
    } catch (err) {
      if (errnoCode(err) !== "EEXIST") throw wrapWriteError(err, lock);
      const age = await fs.stat(lock).then(
        (s) => Date.now() - s.mtimeMs,
        () => 0,
      );
      if (age > LOCK_STALE_MS) {
        // Lock huérfano (ventana que se cerró a mitad): se descarta.
        await fs.rm(lock, { force: true }).catch(() => undefined);
        continue;
      }
      await delay(150);
    }
  }
  throw new NewtError("BUSY", "Otra ventana de VSCode está aplicando Newt en este momento.", lock);
}
