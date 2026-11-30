import { ATTRS, fmt } from "./data.mjs";

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LS_ACTOR = "ocultos.actorActivo";
const ESTADO = { attrs: new Set(), imps: new Set(), extra: "", arma: "0" };

const disponibles = () => game.actors.filter(a => (a.type === "pj" || a.type === "npc") && a.isOwner);

function activo(lista) {
  const guardado = localStorage.getItem(LS_ACTOR);
  return lista.find(a => a.id === guardado) ?? lista.find(a => a.id === game.user.character?.id) ?? lista[0] ?? null;
}

const parseExtra = txt => (String(txt || "").replace(/−/g, "-").match(/[+-]?\d+/g) || []).reduce((a, n) => a + parseInt(n, 10), 0);

function pintar(pop) {
  const lista = disponibles();
  const actor = activo(lista);
  let h = `<div class="oc-cuerpo">`;
  if (!actor) {
    h += `<p class="oc-sub">No tienes ningún personaje. Crea una ficha o pídesela al director.</p>`;
  } else {
    const s = actor.system;
    h += `<div class="oc-fila"><label>Tirando como</label>
        <select data-r="actor">${lista.map(a => `<option value="${a.id}" ${a.id === actor.id ? "selected" : ""}>${esc(a.name)}${a.type === "npc" ? " (NPC)" : ""}</option>`).join("")}</select></div>
      <div class="oc-seccion"><span>Atributos</span><small>valor + modificador</small></div>
      <div class="oc-chips">${ATTRS.map(k => `<label class="oc-chip"><input type="checkbox" data-r="attr" value="${k}" ${ESTADO.attrs.has(k) ? "checked" : ""}><span>${k}<small>${s.atributos[k]} ${fmt(s.mods[k])}</small></span></label>`).join("")}</div>
      <div class="oc-seccion"><span>Improntas</span><small>+3 cada una</small></div>
      <div class="oc-chips imp">${[1, 2, 3].map(n => `<label class="oc-chip"><input type="checkbox" data-r="imp" value="${n}" ${ESTADO.imps.has(n) ? "checked" : ""}><span>${esc(s[`impronta${n}`] || "Impronta " + n)}</span></label>`).join("")}</div>
      <div class="oc-fila dos"><input type="text" data-r="extra" placeholder="Extra: +1 -2" value="${esc(ESTADO.extra)}">
        <button type="button" class="oc-btn azul" data-r="tirar">🎲 Tirar 3d10</button></div>`;
    const armas = s.armas ?? [];
    h += `<div class="oc-seccion"><span>Arma</span></div>`;
    h += armas.length
      ? `<div class="oc-fila dos"><select data-r="arma">${armas.map((a, i) => `<option value="${i}" ${String(i) === ESTADO.arma ? "selected" : ""}>${esc(a.nombre || "Arma " + (i + 1))}</option>`).join("")}</select>
         <button type="button" class="oc-btn rosa" data-r="atacar">🗡️ Atacar</button></div>`
      : `<p class="oc-sub">Sin armas en la ficha (pestaña Combate).</p>`;
  }
  pop.innerHTML = h + `</div>`;
}

async function onClick(ev) {
  const btn = ev.target.closest("button[data-r]");
  if (!btn) return;
  const actor = activo(disponibles());
  if (!actor) return;
  if (btn.dataset.r === "tirar") {
    await actor.tirar({ atributos: ATTRS.filter(k => ESTADO.attrs.has(k)), improntas: [...ESTADO.imps].sort(), extra: parseExtra(ESTADO.extra) });
  } else if (btn.dataset.r === "atacar") {
    await actor.atacar(Number(ESTADO.arma) || 0);
  }
}

function onChange(ev, pop) {
  const el = ev.target.closest("[data-r]");
  if (!el) return;
  switch (el.dataset.r) {
    case "actor": localStorage.setItem(LS_ACTOR, el.value); ESTADO.attrs.clear(); ESTADO.imps.clear(); ESTADO.arma = "0"; pintar(pop); break;
    case "attr": el.checked ? ESTADO.attrs.add(el.value) : ESTADO.attrs.delete(el.value); break;
    case "imp": el.checked ? ESTADO.imps.add(Number(el.value)) : ESTADO.imps.delete(Number(el.value)); break;
    case "arma": ESTADO.arma = el.value; break;
  }
}

const abiertas = new Set();

/** Contenido de la ventana «Calculadora de tirada». */
export function crearCalculadora() {
  const el = document.createElement("div");
  el.className = "ocultos-calc-win";
  el.addEventListener("click", onClick);
  el.addEventListener("change", ev => onChange(ev, el));
  el.addEventListener("input", ev => { if (ev.target.dataset?.r === "extra") ESTADO.extra = ev.target.value; });
  abiertas.add(el);
  pintar(el);
  return el;
}

export function repintarCalculadoras() {
  for (const el of [...abiertas]) {
    if (!el.isConnected) { abiertas.delete(el); continue; }
    pintar(el);
  }
}
