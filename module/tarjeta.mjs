const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const signo = n => (n >= 0 ? "+" : "") + n;

const fila = (etq, valor) => `<div class="ot-fila"><span>${esc(etq)}</span><span class="ot-val">${valor}</span></div>`;

/**
 * Tarjeta de tirada de OCULTOS. El contenedor lleva la clase "dice-roll"
 * para que Foundry no la sustituya por su tarjeta estándar.
 *
 *  [Título: atributos usados]
 *  [Subtítulo: improntas usadas]
 *  ─────────
 *  Resultado (grande) · Modificador · Atributo · Impronta · Extra · Arma · Tirada
 *  ─────────
 *  Aspecto temporal (negrita) · Eco
 */
export function tarjetaTirada({
  titulo, subtitulo = [], total = null, modificador = null,
  atributos = [], improntas = [], extra = null, arma = null, filas = [],
  dados = [], usados = null, res = null, regla = "", aspecto = null, eco = null, icono = null
}) {
  const chips = dados.map((d, i) => `<i class="ot-dado ${!usados || usados.has(i) ? "usado" : ""}">${esc(d)}</i>`).join("");
  const subs = subtitulo.filter(Boolean);
  const cuerpo = [
    total === null ? "" : `<div class="ot-fila ot-principal"><span>Resultado</span><b class="ot-total">${esc(total)}</b></div>`,
    modificador === null ? "" : fila("Modificador", esc(signo(modificador))),
    atributos.length ? fila("Atributo", atributos.map(o => esc(o.m == null ? `${o.k} ${o.v}` : `${o.k} ${o.v} ${signo(o.m)}`)).join(" · ")) : "",
    improntas.length ? fila("Impronta", improntas.map(n => esc(`${n} (+3)`)).join(" · ")) : "",
    extra ? fila("Extra", esc(signo(extra))) : "",
    arma ? fila("Arma", esc(arma)) : "",
    ...filas.map(f => fila(f.etq, esc(f.val))),
    dados.length ? `<div class="ot-fila"><span>Tirada</span><span class="ot-dados">${chips}</span></div>` : "",
    res ? `<div class="ot-badge-wrap"><span class="ot-badge ${res.cls}">${esc(res.texto)}</span></div>` : "",
    regla ? `<div class="ot-regla">${esc(regla)}</div>` : ""
  ].join("");
  const avisos = [
    aspecto ? `<div class="ot-aspecto">${esc(aspecto)}</div>` : "",
    eco ? `<div class="ot-eco">${esc(eco)}</div>` : ""
  ].join("");
  return `<div class="dice-roll ocultos-tirada ${res?.cls ?? ""}">
    <div class="ot-cab">${icono ? `<img class="ot-ico" src="${esc(icono)}" alt="">` : ""}<div class="ot-titulo">${esc(titulo)}</div>${subs.length ? `<div class="ot-sub">${subs.map(esc).join(" · ")}</div>` : ""}</div>
    <hr class="ot-sep">
    ${cuerpo}
    ${avisos ? `<hr class="ot-sep">${avisos}` : ""}
  </div>`;
}

/** Misma estructura para las tiradas por comando del chat (/r 1d100, etc.). */
export function tarjetaGenerica({ titulo, total, modificador = 0, terminos = [] }) {
  const filasDados = terminos.map(t => {
    const chips = t.resultados.map(r => `<i class="ot-dado ${r.activo ? "usado" : "descartado"}">${esc(r.v)}</i>`).join("");
    return `<div class="ot-fila"><span>Tirada${terminos.length > 1 ? ` <small>${esc(t.expr)}</small>` : ""}</span><span class="ot-dados">${chips}</span></div>`;
  }).join("");
  return `<div class="dice-roll ocultos-tirada ocultos-generica">
    <div class="ot-cab"><div class="ot-titulo">${esc(titulo)}</div></div>
    <hr class="ot-sep">
    <div class="ot-fila ot-principal"><span>Resultado</span><b class="ot-total">${esc(total)}</b></div>
    ${modificador ? fila("Modificador", esc(signo(modificador))) : ""}
    ${filasDados}
  </div>`;
}
