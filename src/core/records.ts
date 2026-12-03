// Registro de instalaciones de VSCode que Newt ha parcheado: ~/.newt/installs.json
// Lo necesita el hook vscode:uninstall, que corre sin API vscode y no conoce appRoot.
// Si el usuario desinstala la extensión sin pasar por "Newt: Desinstalar", el hook
// recorre este registro y deja cada instalación como estaba.

import { promises as fs } from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { atomicWrite, exists } from "./fsutil";

interface RecordsFile {
  installs: string[];
}

/** NEWT_RECORDS_FILE permite aislar los tests del registro real. */
export function recordsFile(): string {
  return process.env.NEWT_RECORDS_FILE ?? path.join(os.homedir(), ".newt", "installs.json");
}

export async function listRecords(): Promise<string[]> {
  try {
    const raw = JSON.parse(await fs.readFile(recordsFile(), "utf8")) as Partial<RecordsFile>;
    return Array.isArray(raw.installs) ? raw.installs.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

async function save(installs: string[]): Promise<void> {
  const file = recordsFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await atomicWrite(file, JSON.stringify({ installs } satisfies RecordsFile, null, 2) + "\n");
}

export async function addRecord(appRoot: string): Promise<void> {
  const current = await listRecords();
  // Se aprovecha para olvidar instalaciones que ya no existen (versiones viejas tras un update).
  const alive: string[] = [];
  for (const r of current) if (r !== appRoot && (await exists(r))) alive.push(r);
  const next = [...alive, appRoot];
  if (next.length !== current.length || next.some((r, i) => r !== current[i])) await save(next);
}

export async function removeRecord(appRoot: string): Promise<void> {
  const current = await listRecords();
  if (current.includes(appRoot)) await save(current.filter((r) => r !== appRoot));
}

export async function clearRecords(): Promise<void> {
  await fs.rm(recordsFile(), { force: true });
}
