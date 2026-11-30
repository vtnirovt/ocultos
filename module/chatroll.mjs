import { tarjetaGenerica } from "./tarjeta.mjs";
import { CentralRoll, valorDados } from "./rolls.mjs";

/**
 * Las tiradas por comando (/r 1d100, /r 2d6+3...) usan la misma estructura
 * visual que las tarjetas del sistema.
 */
export function iniciarTarjetasGenericas() {
  // Cualquier tirada «3d10» (con o sin +/- números), p. ej. /r 3d10+2, se convierte a la regla
  // de dados del manual justo antes de crear el mensaje.
  Hooks.on("preCreateChatMessage", message => {
    try {
      const r = message.rolls?.[0];
      if (!r || r instanceof CentralRoll || message.flags?.ocultos) return;
      if (!/^3d10([+-]\d+)*$/i.test(String(r.formula).replace(/\s+/g, ""))) return;
      const dado = r.dice?.[0];
      if (!dado || dado.faces !== 10) return;
      const dados = dado.results.filter(x => x.active !== false).map(x => x.result);
      if (dados.length !== 3) return;
      const mod = r.total - dados.reduce((a, b) => a + b, 0);
      const data = r.toJSON();
      data.class = "CentralRoll";
      data.options = { ...(data.options ?? {}), mod, titulo: "Tirada de 3d10" };
      data.total = valorDados(dados) + mod;
      message.updateSource({ rolls: [JSON.stringify(data)], content: String(data.total) });
    } catch (err) { console.warn("OCULTOS | No se pudo aplicar la regla de 3d10 al comando", err); }
  });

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
