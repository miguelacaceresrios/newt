// newt-runtime: se carga desde workbench.html con <script src> (origen 'self', D-007/D-014).
// Corre en el renderer del workbench: solo DOM, sin API de VSCode ni Node (regla 5).
// Recarga en vivo: lee newt-skins.css cada segundo mientras la ventana está visible y, si
// cambió, lo aplica en un <style> sin recargar la ventana. Si algo falla, se queda el <link>
// cargado al arrancar: Newt sigue funcionando como antes, solo que sin cambios en vivo.
(() => {
  const URL_CSS = "./newt-skins.css";
  const INTERVAL_MS = 1000;
  const found = document.getElementById("newt-skins-link");
  if (!(found instanceof HTMLLinkElement)) return;
  const link = found;

  /** @type {HTMLStyleElement | null} */
  let style = null;
  let busy = false;
  let warned = false;

  async function tick() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const res = await fetch(URL_CSS, { cache: "no-store" });
      if (!res.ok) return;
      const css = await res.text();
      if (!style) {
        style = document.createElement("style");
        style.id = "newt-skins-live";
        // Justo detrás del <link>: mismo orden en la cascada que el CSS que reemplaza.
        link.after(style);
        style.textContent = css;
        link.disabled = true;
      } else if (style.textContent !== css) {
        style.textContent = css;
      }
    } catch (err) {
      if (!warned) console.warn("[newt] recarga en vivo no disponible:", err);
      warned = true;
    } finally {
      busy = false;
    }
  }

  setInterval(() => void tick(), INTERVAL_MS);
  document.addEventListener("visibilitychange", () => void tick());
})();
