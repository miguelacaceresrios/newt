// Hook "vscode:uninstall" (package.json). VSCode lo ejecuta con Node, sin API vscode,
// cuando la extensión se desinstala por completo (al reiniciar VSCode tras desinstalarla).
// Deja cada instalación registrada como estaba: quita el bloque, recalcula el checksum,
// borra assets y backups. Nunca lanza: un fallo aquí no puede afectar a VSCode.

import { removePatch } from "./core/installer";
import { clearRecords, listRecords } from "./core/records";
import { resolvePaths } from "./core/workbench";

async function main(): Promise<void> {
  for (const appRoot of await listRecords()) {
    try {
      const paths = await resolvePaths(appRoot);
      await removePatch(paths, { deleteBackups: true });
      console.log(`[newt] restaurado: ${appRoot}`);
    } catch (err) {
      console.error(`[newt] no se pudo restaurar ${appRoot}:`, err);
    }
  }
  await clearRecords().catch(() => undefined);
}

main().catch((err) => console.error("[newt] uninstall:", err));
