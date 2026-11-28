import { ATTRS, CATEGORIAS, ATTR_CLAVE, fmt } from "./data.mjs";
import { CentralRoll, clasificar, valorDados, reglaDados, ecoPermitido } from "./rolls.mjs";

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const { ChatMessage } = foundry.documents;
const { Roll } = foundry.dice;

export class OcultosActor extends foundry.documents.Actor {
  /** Los jugadores solo pueden elegir el tipo "Personaje" al crear un actor. */
  static async createDialog(data = {}, createOptions = {}, options = {}) {
    if (!game.user.isGM) options = { ...options, types: ["pj"] };
    return super.createDialog(data, createOptions, options);
  }

  async _publicar(rolls, etiqueta, total, res, detalle) {
    const content = `<div class="ocultos-tirada">
      <div class="ot-titulo">${esc(etiqueta)}</div>
      <div class="ot-total">${total}${res ? ` <span class="ot-res ${res.cls}">${res.texto}</span>` : ""}</div>
      <div class="ot-detalle">${esc(detalle)}${res?.nota ? " | " + esc(res.nota) : ""}</div></div>`;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      rolls, content, sound: CONFIG.sounds.dice
    });
  }

  /** Tirada estándar: 3d10 central + mods. */
  async tirar({ etiqueta, atributos = [], improntas = 0, extra = 0, bono = 0, dificultad = null } = {}) {
    const mods = this.system.mods ?? {};
    const atr = this.system.atributos ?? {};
    // Atributo: valor + modificador (regla del manual).
    const detalleAtr = atributos.map(k => ({ k, v: atr[k] ?? 0, m: mods[k] ?? 0 }));
    const modAtr = detalleAtr.reduce((s, o) => s + o.v + o.m, 0);
    const roll = new CentralRoll("3d10", {}, { mod: modAtr + improntas * 3 + extra + bono });
    await roll.evaluate();
    const dados = CentralRoll.valores(roll);
    const partes = [`Dados ${dados.join(", ")} → ${valorDados(dados)} (${reglaDados(dados)})`];
    if (detalleAtr.length) partes.push(`Atributo ${detalleAtr.map(o => `${o.k} ${o.v}${fmt(o.m)}`).join(", ")} = ${fmt(modAtr)}`);
    if (improntas) partes.push(`Improntas ${fmt(improntas * 3)}`);
    if (bono) partes.push(`Arma ${fmt(bono)}`);
    if (extra) partes.push(`Extra ${fmt(extra)}`);
    if (dificultad !== null) partes.push(`Dificultad ${dificultad}`);
    if (this.system.eco !== undefined) partes.push(ecoPermitido(dados) ? "Puedes gastar 1 Eco para repetir" : "No se puede repetir con Eco");
    await this._publicar([roll], etiqueta ?? this.name, roll.total, clasificar(dados, roll.total, dificultad), partes.join(" | "));
  }

  /** Tira los 8d10 de atributos (una sola vez) y deja los resultados por asignar. */
  async tirarDadosAtributos() {
    const s = this.system;
    if (s.asigFijada) return ui.notifications.warn("Tus atributos ya están fijados. Pídele al director que los habilite.");
    if (s.dadosUsados) return ui.notifications.warn("Ya tiraste los dados. Pídele al director que te los habilite de nuevo.");
    const roll = await new Roll("8d10").evaluate();
    const pool = roll.dice[0].results.map(r => r.result);
    const ceros = Object.fromEntries(ATTRS.map(k => [k, 0]));
    await this.update({ "system.dadosPool": pool, "system.dadosUsados": true, "system.dadosAsig": [], "system.atributos": ceros });
    await this._publicar([roll], `${this.name} · Atributos (8d10)`, pool.join(" · "), null, `Resultados por asignar: ${pool.join(", ")}`);
  }

  /** Ataque con arma: 3d10 central + atributo del arma + bono. */
  async atacar(index) {
    const a = this.system.armas[index];
    if (!a) return;
    const cat = CATEGORIAS[a.categoria] ?? CATEGORIAS["Melee ligero"];
    const clave = ATTR_CLAVE[cat.atributo];
    await this.tirar({
      etiqueta: `${this.name} · ${a.nombre || "Arma"}`,
      atributos: this.system.mods ? [clave] : [], bono: cat.bono
    });
  }

  /** Fórmula libre de monstruo (ej. 3d10+5). Si es exactamente 3d10 usa el valor central. */
  async tirarFormula(nombre, formula) {
    const txt = String(formula || "").toLowerCase().replace(/\s+/g, "").replace(/−/g, "-");
    if (!txt) return ui.notifications.warn("Escribe una fórmula, por ejemplo 3d10+5.");
    if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(txt)) return ui.notifications.warn("Fórmula no válida. Usa dados y números, por ejemplo 3d10+5 o 2d6-1.");
    let total = 0, dados3 = null;
    const rolls = [], partes = [];
    for (const t of txt.match(/[+-]?(\d*d\d+|\d+)/g)) {
      const signo = t[0] === "-" ? -1 : 1;
      const cuerpo = t.replace(/^[+-]/, "");
      const m = cuerpo.match(/^(\d*)d(\d+)$/);
      if (m) {
        const n = Math.min(parseInt(m[1] || "1", 10), 50);
        const caras = Math.max(1, Math.min(parseInt(m[2], 10), 1000));
        const r = await new Roll(`${n}d${caras}`).evaluate();
        rolls.push(r);
        const res = r.dice[0].results.map(x => x.result);
        let valor;
        if (n === 3 && caras === 10) { dados3 = res; valor = valorDados(res); }
        else valor = res.reduce((a, b) => a + b, 0);
        total += signo * valor;
        partes.push(`${n}d${caras} [${res.join(",")}]`);
      } else {
        total += signo * parseInt(cuerpo, 10);
        partes.push(fmt(signo * parseInt(cuerpo, 10)));
      }
    }
    await this._publicar(rolls, `${this.name} · ${nombre || "Ataque"}`, total, dados3 ? clasificar(dados3, total) : null, partes.join(" "));
  }
}
