import { ATTRS, fmt } from "./data.mjs";
import { iniciarCombate, agregarACombate, terminarCombate } from "./combate.mjs";

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LS_ACTOR = "ocultos.actorActivo";
const ESTADO = { attrs: new Set(), imps: new Set(), extra: "", dif: "", arma: "0" };

const disponibles = () => game.actors.filter(a => (a.type === "pj" || a.type === "npc") && a.isOwner);

function activo(lista) {
  const guardado = localStorage.getItem(LS_ACTOR);
  return lista.find(a => a.id === guardado) ?? lista.find(a => a.id === game.user.character?.id) ?? lista[0] ?? null;
}

function parseExtra(txt) {
  return (String(txt || "").replace(/−/g, "-").match(/[+-]?\d+/g) || []).reduce((a, n) => a + parseInt(n, 10), 0);
}

function pintar(panel) {
  const est = ESTADO;
  const lista = disponibles();
  const actor = activo(lista);
  let h = `<summary>🎲 Tirada de 3d10</summary><div class="op-cuerpo">`;

  if (!actor) {
    h += `<p class="op-sub">No tienes ningún personaje. Crea una ficha de personaje o pídesela al director.</p>`;
  } else {
    const s = actor.system;
    h += `<label>Tirando como</label>
      <select data-r="actor">${lista.map(a => `<option value="${a.id}" ${a.id === actor.id ? "selected" : ""}>${esc(a.name)}${a.type === "npc" ? " (NPC)" : ""}</option>`).join("")}</select>
      <div class="op-attrs">${ATTRS.map(k => `<label class="op-ck"><input type="checkbox" data-r="attr" value="${k}" ${est.attrs.has(k) ? "checked" : ""}> ${k} (${s.atributos[k]} ${fmt(s.mods[k])})</label>`).join("")}</div>
      <div class="op-imps">${[1, 2, 3].map(n => `<label class="op-ck"><input type="checkbox" data-r="imp" value="${n}" ${est.imps.has(n) ? "checked" : ""}> ${esc(s[`impronta${n}`] || "Impronta " + n)} (+3)</label>`).join("")}</div>
      <div class="op-fila"><div><label>Modificador extra</label><input type="text" data-r="extra" placeholder="+1 -2" value="${esc(est.extra)}"></div>
      <div><label>Dificultad</label><input type="number" data-r="dif" placeholder="—" value="${esc(est.dif)}"></div></div>
      <p class="op-sub">Fácil ≤8 · Normal 9–15 · Difícil 16+</p>
      <button type="button" class="op-btn azul" data-r="tirar">🎲 Tirar 3d10</button>`;

    const armas = s.armas ?? [];
    h += `<div class="op-sep"></div><label>Atacar con arma</label>`;
    if (armas.length) {
      h += `<select data-r="arma">${armas.map((a, i) => `<option value="${i}" ${String(i) === est.arma ? "selected" : ""}>${esc(a.nombre || "Arma " + (i + 1))}</option>`).join("")}</select>
        <button type="button" class="op-btn rosa" data-r="atacar">🗡️ Tirar ataque</button>`;
    } else {
      h += `<p class="op-sub">Este personaje no tiene armas en su ficha (pestaña Combate).</p>`;
    }
  }

  if (game.user.isGM) {
    h += `<div class="op-sep"></div><label>Combate e iniciativa</label>
      <button type="button" class="op-btn dorado" data-r="ini">⚔ Iniciar combate</button>
      <button type="button" class="op-btn" data-r="agr">+ Agregar a iniciativa</button>
      <button type="button" class="op-btn peligro" data-r="fin">🚪 Terminar combate</button>
      <div class="op-sep"></div><label>Director</label>
      <button type="button" class="op-btn" data-r="exp">+5 EXP a todos los PJ (fin de partida)</button>
      <button type="button" class="op-btn" data-r="nueva">Nueva partida: reiniciar Eco y Arcanos de los PJ</button>`;
  }
  panel.innerHTML = h + `</div>`;
}

async function onClick(ev, panel) {
  const btn = ev.target.closest("button[data-r]");
  if (!btn) return;
  const est = ESTADO;
  const actor = activo(disponibles());
  switch (btn.dataset.r) {
    case "tirar": {
      if (!actor) return;
      const dif = est.dif === "" ? null : Number(est.dif);
      await actor.tirar({
        atributos: ATTRS.filter(k => est.attrs.has(k)), improntas: est.imps.size,
        extra: parseExtra(est.extra), dificultad: Number.isNaN(dif) ? null : dif
      });
      break;
    }
    case "atacar":
      if (actor) await actor.atacar(Number(est.arma) || 0);
      break;
    case "ini": await iniciarCombate(); break;
    case "agr": await agregarACombate(); break;
    case "fin": await terminarCombate(); break;
    case "nueva": {
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Nueva partida" },
        content: "<p>Todos los PJ: Puntos Arcanos vuelven a 3. Eco: si tienen más de 3 se conserva; con 3 o menos vuelve a 3. ¿Continuar?</p>", rejectClose: false
      });
      if (!ok) return;
      for (const a of game.actors.filter(x => x.type === "pj")) await a.update({ "system.eco": a.system.eco > 3 ? a.system.eco : 3, "system.arcanoPuntos": 3 });
      ui.notifications.info("Eco y Puntos Arcanos reiniciados para la nueva partida.");
      break;
    }
    case "exp": {
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Fin de partida" }, content: "<p>¿Sumar +5 EXP a todos los personajes de jugador (PJ)?</p>", rejectClose: false
      });
      if (!ok) return;
      for (const a of game.actors.filter(x => x.type === "pj")) await a.update({ "system.exp": a.system.exp + 5 });
      ui.notifications.info("+5 EXP sumados a todos los PJ.");
      break;
    }
  }
}

function onChange(ev, panel) {
  const el = ev.target.closest("[data-r]");
  if (!el) return;
  const est = ESTADO;
  switch (el.dataset.r) {
    case "actor": localStorage.setItem(LS_ACTOR, el.value); est.attrs.clear(); est.imps.clear(); est.arma = "0"; pintar(panel); break;
    case "attr": el.checked ? est.attrs.add(el.value) : est.attrs.delete(el.value); break;
    case "imp": el.checked ? est.imps.add(Number(el.value)) : est.imps.delete(Number(el.value)); break;
    case "arma": est.arma = el.value; break;
  }
}

function crearPanel() {
  const panel = document.createElement("details");
  panel.className = "ocultos-panel";
  panel.open = true;
  panel.addEventListener("click", ev => onClick(ev, panel));
  panel.addEventListener("change", ev => onChange(ev, panel));
  panel.addEventListener("input", ev => {
    const el = ev.target.closest("[data-r]");
    if (el?.dataset.r === "extra") ESTADO.extra = el.value;
    if (el?.dataset.r === "dif") ESTADO.dif = el.value;
  });
  panel._pintar = () => pintar(panel);
  pintar(panel);
  return panel;
}

export function repintarPaneles() {
  document.querySelectorAll(".ocultos-panel").forEach(p => p._pintar?.());
}

/** Ventana emergente con la calculadora de tirada y las herramientas del director. */
class Herramientas extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ocultos-herramientas",
    classes: ["ocultos", "ocultos-ventana"],
    window: { title: "Herramientas OCULTOS", icon: "fa-solid fa-dice-d10", resizable: true },
    position: { width: 360, height: 640 }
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
function marcarBoton(activo) {
  document.querySelectorAll(".ocultos-tab-btn").forEach(b => b.classList.toggle("activa", activo));
}

export async function abrirHerramientas() {
  if (ventana?.rendered) return ventana.close();
  ventana ??= new Herramientas();
  await ventana.render({ force: true });
  marcarBoton(true);
}

/** Botón junto a las pestañas de la barra lateral (al lado del chat). */
export function insertarBotonSidebar(root) {
  if (!(root instanceof HTMLElement) || root.querySelector(".ocultos-tab-btn")) return;
  const ref = root.querySelector("#sidebar-tabs [data-tab], nav.tabs [data-tab]");
  if (!ref) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = ("ocultos-tab-btn " + ref.className).replace(/\bactive\b/g, "").replace(/\bfa-[\w-]+/g, "") + " fa-solid fa-dice-d10";
  btn.dataset.tooltip = "Herramientas OCULTOS";
  btn.setAttribute("aria-label", "Herramientas OCULTOS");
  btn.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); abrirHerramientas(); });
  const li = ref.closest("li");
  if (li) { const nuevo = document.createElement("li"); nuevo.append(btn); li.parentElement.append(nuevo); }
  else ref.parentElement.append(btn);
  document.querySelector(".ocultos-fab")?.remove();
  marcarBoton(!!ventana?.rendered);
}

/** Plan B: botón flotante si no se encontró la barra lateral. */
export function botonFlotanteSiHaceFalta() {
  if (document.querySelector(".ocultos-tab-btn")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ocultos-tab-btn ocultos-fab fa-solid fa-dice-d10";
  b.dataset.tooltip = "Herramientas OCULTOS";
  b.addEventListener("click", () => abrirHerramientas());
  document.body.append(b);
}
