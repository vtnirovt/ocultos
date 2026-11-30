import { crearCalculadora } from "./calc.mjs";
import { tiradaPrueba } from "./rolls.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;

function crearTabla() {
  const el = document.createElement("div");
  el.className = "ocultos-panel";
  el.innerHTML = `<div class="op-cuerpo">
    <div class="o-tabla-dif">
      <div class="t-fila caos"><span>1, 1, 1</span><span>Caos</span></div>
      <div class="t-fila pifia"><span>1, 1</span><span>Pifia</span></div>
      <div class="t-fila neutro"><span>−8</span><span>Fácil</span></div>
      <div class="t-fila neutro"><span>9–15</span><span>Normal</span></div>
      <div class="t-fila neutro"><span>+16</span><span>Difícil</span></div>
      <div class="t-fila exito"><span>10, 10</span><span>Éxito</span></div>
      <div class="t-fila milagro"><span>10, 10, 10</span><span>Milagro</span></div>
    </div></div>`;
  return el;
}

function crearHerramientas() {
  const panel = document.createElement("div");
  panel.className = "ocultos-panel";
  panel.innerHTML = `<div class="op-cuerpo">
    <label>Director</label>
    <button type="button" class="op-btn" data-r="exp">+5 EXP a todos los PJ (fin de partida)</button>
    <button type="button" class="op-btn" data-r="nueva">Nueva partida: reiniciar Eco y Arcanos de los PJ</button>
    <p class="op-sub">Para el combate usa la pestaña Combate de Foundry.</p>
    <div class="op-sep"></div>
    <label>Dados de prueba</label>
    <p class="op-sub">Tira 3d10 con resultados fijos para ver la tarjeta y los efectos.</p>
    <div class="op-pruebas">
      <button type="button" class="op-btn caos" data-r="prueba" data-dados="1,1,1" data-nombre="Caos">Caos<small>1 · 1 · 1</small></button>
      <button type="button" class="op-btn pifia" data-r="prueba" data-dados="1,1,7" data-nombre="Pifia">Pifia<small>1 · 1 · 7</small></button>
      <button type="button" class="op-btn" data-r="prueba" data-dados="4,4,9" data-nombre="Doble 2 a 5">Doble 2–5<small>4 · 4 · 9</small></button>
      <button type="button" class="op-btn" data-r="prueba" data-dados="7,7,3" data-nombre="Doble 6 a 9">Doble 6–9<small>7 · 7 · 3</small></button>
      <button type="button" class="op-btn" data-r="prueba" data-dados="5,5,5" data-nombre="Triple">Triple<small>5 · 5 · 5</small></button>
      <button type="button" class="op-btn" data-r="prueba" data-dados="2,5,8" data-nombre="Normal">Normal<small>2 · 5 · 8</small></button>
      <button type="button" class="op-btn exito" data-r="prueba" data-dados="10,10,3" data-nombre="Éxito">Éxito<small>10 · 10 · 3</small></button>
      <button type="button" class="op-btn milagro" data-r="prueba" data-dados="10,10,10" data-nombre="Milagro">Milagro<small>10 · 10 · 10</small></button>
    </div>
  </div>`;
  panel.addEventListener("click", async ev => {
    const btn = ev.target.closest("button[data-r]");
    if (!btn || !game.user.isGM) return;
    switch (btn.dataset.r) {
      case "prueba":
        return tiradaPrueba(btn.dataset.dados.split(",").map(Number), btn.dataset.nombre);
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

/** Pestañitas de la barra lateral. gm: true = solo las ve el director. */
const PANELES = {
  calculadora: { icono: "fa-dice-d20", tooltip: "Calculadora de tirada", titulo: "OCULTOS · Calculadora de tirada", gm: false, ancho: 340, alto: 640, crear: crearCalculadora },
  dificultades: { icono: "fa-table-list", tooltip: "Tabla de dificultades", titulo: "OCULTOS · Tabla de dificultades", gm: false, ancho: 300, alto: 400, crear: crearTabla },
  herramientas: { icono: "fa-dice-d10", tooltip: "Herramientas OCULTOS (director)", titulo: "OCULTOS · Herramientas del director", gm: true, ancho: 340, alto: 560, crear: crearHerramientas }
};

class PanelVentana extends ApplicationV2 {
  constructor(clave) {
    const c = PANELES[clave];
    super({
      id: `ocultos-panel-${clave}`, classes: ["ocultos", "ocultos-ventana"],
      window: { title: c.titulo, icon: `fa-solid ${c.icono}`, resizable: true },
      position: { width: c.ancho, height: c.alto }
    });
    this.clave = clave;
  }
  async _renderHTML() { return PANELES[this.clave].crear(); }
  _replaceHTML(result, content) { content.replaceChildren(result); }
  async close(options) {
    const r = await super.close(options);
    marcar(this.clave, false);
    return r;
  }
}

const ventanas = {};
const visibles = () => Object.keys(PANELES).filter(k => !PANELES[k].gm || game.user.isGM);
const marcar = (clave, activo) => document.querySelectorAll(`[data-ocultos-panel="${clave}"]`).forEach(b => b.classList.toggle("activa", activo));

export async function abrirPanel(clave) {
  const c = PANELES[clave];
  if (!c || (c.gm && !game.user.isGM)) return;
  if (ventanas[clave]?.rendered) return ventanas[clave].close();
  ventanas[clave] ??= new PanelVentana(clave);
  // Se abre junto al chat, a la izquierda de la barra lateral.
  const left = Math.max(20, window.innerWidth - 320 - c.ancho - 20);
  await ventanas[clave].render({ force: true, position: { left, top: 70 } });
  marcar(clave, true);
}

/** Añade las pestañitas junto a las de la barra lateral. */
export function insertarBotones(root) {
  if (!(root instanceof HTMLElement)) return;
  const ref = root.querySelector("#sidebar-tabs [data-tab], nav.tabs [data-tab]");
  if (!ref) return;
  const li = ref.closest("li");
  for (const clave of visibles()) {
    if (root.querySelector(`[data-ocultos-panel="${clave}"]`)) continue;
    const c = PANELES[clave];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.ocultosPanel = clave;
    btn.className = ("ocultos-tab-btn " + ref.className).replace(/\bactive\b/g, "").replace(/\bfa-[\w-]+/g, "") + ` fa-solid ${c.icono}`;
    btn.dataset.tooltip = c.tooltip;
    btn.setAttribute("aria-label", c.tooltip);
    btn.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); abrirPanel(clave); });
    if (li) { const nuevo = document.createElement("li"); nuevo.append(btn); li.parentElement.append(nuevo); }
    else ref.parentElement.append(btn);
    marcar(clave, !!ventanas[clave]?.rendered);
  }
  if (document.querySelector(".ocultos-tab-btn")) document.querySelectorAll(".ocultos-fab").forEach(b => b.remove());
}

/** Plan B: botones flotantes si no se encontró la barra lateral. */
export function botonesFlotantesSiHaceFalta() {
  if (document.querySelector(".ocultos-tab-btn")) return;
  visibles().forEach((clave, i) => {
    const c = PANELES[clave];
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.ocultosPanel = clave;
    b.className = `ocultos-tab-btn ocultos-fab fa-solid ${c.icono}`;
    b.style.bottom = `${150 + i * 46}px`;
    b.dataset.tooltip = c.tooltip;
    b.addEventListener("click", () => abrirPanel(clave));
    document.body.append(b);
  });
}
