const { ApplicationV2, DialogV2 } = foundry.applications.api;

function crearPanel() {
  const panel = document.createElement("div");
  panel.className = "ocultos-panel";
  panel.innerHTML = `<div class="op-cuerpo">
    <label>Tabla de dificultades</label>
    <div class="o-tabla-dif">
      <div class="t-fila caos"><span>1, 1, 1</span><span>Caos</span></div>
      <div class="t-fila pifia"><span>1, 1</span><span>Pifia</span></div>
      <div class="t-fila neutro"><span>−8</span><span>Fácil</span></div>
      <div class="t-fila neutro"><span>9–15</span><span>Normal</span></div>
      <div class="t-fila neutro"><span>+16</span><span>Difícil</span></div>
      <div class="t-fila exito"><span>10, 10</span><span>Éxito</span></div>
      <div class="t-fila milagro"><span>10, 10, 10</span><span>Milagro</span></div>
    </div>
    <div class="op-sep"></div>
    <label>Director</label>
    <button type="button" class="op-btn" data-r="exp">+5 EXP a todos los PJ (fin de partida)</button>
    <button type="button" class="op-btn" data-r="nueva">Nueva partida: reiniciar Eco y Arcanos de los PJ</button>
    <p class="op-sub">Para el combate usa la pestaña Combate de Foundry.</p>
  </div>`;
  panel.addEventListener("click", async ev => {
    const btn = ev.target.closest("button[data-r]");
    if (!btn || !game.user.isGM) return;
    switch (btn.dataset.r) {
      case "exp": {
        const ok = await DialogV2.confirm({ window: { title: "Fin de partida" }, content: "<p>¿Sumar +5 EXP a todos los personajes de jugador (PJ)?</p>", rejectClose: false });
        if (!ok) return;
        for (const a of game.actors.filter(x => x.type === "pj")) await a.update({ "system.exp": a.system.exp + 5 });
        return ui.notifications.info("+5 EXP sumados a todos los PJ.");
      }
      case "nueva": {
        const ok = await DialogV2.confirm({
          window: { title: "Nueva partida" },
          content: "<p>Todos los PJ: Puntos Arcanos vuelven a 3. Eco: si tienen más de 3 se conserva; con 3 o menos vuelve a 3. ¿Continuar?</p>", rejectClose: false
        });
        if (!ok) return;
        for (const a of game.actors.filter(x => x.type === "pj")) {
          await a.update({ "system.eco": a.system.eco > 3 ? a.system.eco : 3, "system.arcanoPuntos": 3 });
        }
        return ui.notifications.info("Eco y Puntos Arcanos reiniciados para la nueva partida.");
      }
    }
  });
  return panel;
}

/** Ventana emergente del director: combate, iniciativa y fin/nueva partida. */
class Herramientas extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ocultos-herramientas",
    classes: ["ocultos", "ocultos-ventana"],
    window: { title: "Herramientas OCULTOS · Director", icon: "fa-solid fa-dice-d10", resizable: true },
    position: { width: 340, height: 520 }
  };
  async _renderHTML() { return crearPanel(); }
  _replaceHTML(result, content) { content.replaceChildren(result); }
  async close(options) {
    const r = await super.close(options);
    marcarBoton(false);
    return r;
  }
}

let ventana = null;
const marcarBoton = activo => document.querySelectorAll(".ocultos-tab-btn").forEach(b => b.classList.toggle("activa", activo));

export async function abrirHerramientas() {
  if (!game.user.isGM) return;
  if (ventana?.rendered) return ventana.close();
  ventana ??= new Herramientas();
  await ventana.render({ force: true });
  marcarBoton(true);
}

/** Botón junto a las pestañas de la barra lateral. Solo lo ve el director. */
export function insertarBotonSidebar(root) {
  if (!game.user.isGM || !(root instanceof HTMLElement) || root.querySelector(".ocultos-tab-btn")) return;
  const ref = root.querySelector("#sidebar-tabs [data-tab], nav.tabs [data-tab]");
  if (!ref) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = ("ocultos-tab-btn " + ref.className).replace(/\bactive\b/g, "").replace(/\bfa-[\w-]+/g, "") + " fa-solid fa-dice-d10";
  btn.dataset.tooltip = "Herramientas OCULTOS (director)";
  btn.setAttribute("aria-label", "Herramientas OCULTOS");
  btn.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); abrirHerramientas(); });
  const li = ref.closest("li");
  if (li) { const nuevo = document.createElement("li"); nuevo.append(btn); li.parentElement.append(nuevo); }
  else ref.parentElement.append(btn);
  document.querySelector(".ocultos-fab")?.remove();
  marcarBoton(!!ventana?.rendered);
}

/** Plan B: botón flotante (solo director) si no se encontró la barra lateral. */
export function botonFlotanteSiHaceFalta() {
  if (!game.user.isGM || document.querySelector(".ocultos-tab-btn")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ocultos-tab-btn ocultos-fab fa-solid fa-dice-d10";
  b.dataset.tooltip = "Herramientas OCULTOS (director)";
  b.addEventListener("click", () => abrirHerramientas());
  document.body.append(b);
}
