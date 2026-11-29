const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const signo = n => (n >= 0 ? "+" : "") + n;

const ICONO = `<svg class="ot-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2 21 9.5 17.5 22h-11L3 9.5Z"/><path d="M12 2v7M3 9.5 12 9l9 .5M12 9 6.5 22M12 9l5.5 13"/></svg>`;

/**
 * Tarjeta de tirada de OCULTOS (Resultado / Modificador / Tirada).
 * El contenedor lleva la clase "dice-roll" para que Foundry no la sustituya por su tarjeta estándar.
 */
export function tarjetaTirada({
  titulo, total = null, etiquetaTotal = "Resultado", modificador = null,
  dados = [], usados = null, res = null, dificultad = null, regla = "", desglose = [], notas = []
}) {
  const chips = dados.map((d, i) => `<i class="ot-dado ${!usados || usados.has(i) ? "usado" : ""}">${esc(d)}</i>`).join("");
  const filaTotal = total === null ? "" : `<div class="ot-fila ot-principal"><span>${esc(etiquetaTotal)}</span><b class="ot-total">${esc(total)}</b></div>`;
  const badge = res ? `<div class="ot-badge ${res.cls}">${esc(res.texto)}</div>` : "";
  const filaMod = modificador === null ? "" : `<div class="ot-fila"><span>Modificador</span><b>${signo(modificador)}</b></div>`;
  const filaDif = dificultad === null ? "" : `<div class="ot-fila"><span>Dificultad</span><b>${esc(dificultad)}</b></div>`;
  const filaDados = dados.length ? `<div class="ot-fila"><span>Tirada</span><span class="ot-dados">${chips}</span></div>` : "";
  const todasNotas = [...(res?.nota ? [res.nota] : []), ...notas];
  return `<div class="dice-roll ocultos-tirada ${res?.cls ?? ""}">
    <div class="ot-cab"><span class="ot-titulo">${esc(titulo)}</span>${ICONO}</div>
    ${filaTotal}${badge}${filaMod}${filaDif}${filaDados}
    ${regla ? `<div class="ot-regla">${esc(regla)}</div>` : ""}
    ${desglose.length ? `<div class="ot-detalle">${desglose.map(esc).join(" · ")}</div>` : ""}
    ${todasNotas.map(n => `<div class="ot-nota">${esc(n)}</div>`).join("")}
  </div>`;
}
