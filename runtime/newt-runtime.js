// Código que se inyecta inline en workbench.html y corre en el renderer del workbench.
// NO tiene acceso a la API de extensiones ni a Node. Solo DOM.
// Responsabilidad: aplicar clases/atributos que CSS puro no puede (ej. marcar
// .monaco-workbench con data-newt para scoping) y observar el DOM (MutationObserver)
// cuando una skin lo necesite.
// Debe ser defensivo: si un selector de VSCode ya no existe, fallar en silencio y loguear a console.
// ESTADO: aún no se inyecta. La CSP del workbench bloquea <script> inline (D-007); cuando haga
// falta, se copiará junto a workbench.html y se cargará con <script src> (origen 'self').
