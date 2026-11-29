import { tarjetaGenerica } from "./tarjeta.mjs";

/**
 * Las tiradas por comando (/r 1d100, /r 2d6+3...) usan la misma estructura
 * visual que las tarjetas del sistema.
 */
export function iniciarTarjetasGenericas() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    try {
      if (!message.isRoll || message.flags?.ocultos || !message.rolls?.length) return;
      const tarjetas = html.querySelectorAll(".dice-roll");
      tarjetas.forEach((el, i) => {
        if (el.classList.contains("ocultos-tirada")) return;
        const roll = message.rolls[i];
        if (!roll?._evaluated) return;
        const dados = roll.terms.filter(t => t instanceof foundry.dice.terms.DiceTerm);
        const suma = dados.reduce((s, t) => s + (Number(t.total) || 0), 0);
        el.outerHTML = tarjetaGenerica({
          titulo: roll.formula, total: roll.total, modificador: roll.total - suma,
          terminos: dados.map(t => ({
            expr: t.expression,
            resultados: t.results.map(r => ({ v: r.result, activo: r.active !== false }))
          }))
        });
      });
    } catch (err) { console.warn("OCULTOS | No se pudo dar formato a la tirada", err); }
  });
}
