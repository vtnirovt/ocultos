import { ATTRS, CATEGORIAS, ATTR_CLAVE, fmt } from "./data.mjs";
import { CentralRoll, clasificar, valorDados, reglaDados, ecoPermitido, indicesUsados } from "./rolls.mjs";
import { tarjetaTirada } from "./tarjeta.mjs";

const { ChatMessage } = foundry.documents;
const { Roll } = foundry.dice;

export class OcultosActor extends foundry.documents.Actor {
  /** Los jugadores solo pueden elegir el tipo "Personaje" al crear un actor. */
  static async createDialog(data = {}, createOptions = {}, options = {}) {
    if (!game.user.isGM) options = { ...options, types: ["pj"] };
    return super.createDialog(data, createOptions, options);
  }

  async _publicar({ rolls, titulo, total = null, dados = [], usados = null, modificador = null, dificultad = null, res = null, regla = "", desglose = [], notas = [] }) {
    const content = tarjetaTirada({ titulo, total, dados, usados, modificador, dificultad, res, regla, desglose, notas });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      rolls, content, sound: CONFIG.sounds.dice,
      flags: { ocultos: { cls: res?.cls ?? null } }
    });
  }

  /** Tirada estándar: dados + valor del atributo + modificador del atributo + bonos. */
  async tirar({ etiqueta, atributos = [], improntas = 0, extra = 0, bono = 0, dificultad = null } = {}) {
    const mods = this.system.mods ?? {};
    const atr = this.system.atributos ?? {};
    const detalleAtr = atributos.map(k => ({ k, v: atr[k] ?? 0, m: mods[k] ?? 0 }));
    const modAtr = detalleAtr.reduce((s, o) => s + o.v + o.m, 0);
    const modTotal = modAtr + improntas * 3 + extra + bono;
    const roll = new CentralRoll("3d10", {}, { mod: modTotal });
    await roll.evaluate();
    const dados = CentralRoll.valores(roll);
    const desglose = [];
    if (detalleAtr.length) desglose.push(`Atributo ${detalleAtr.map(o => `${o.k} ${o.v}${fmt(o.m)}`).join(", ")}`);
    if (improntas) desglose.push(`Improntas ${fmt(improntas * 3)}`);
    if (bono) desglose.push(`Arma ${fmt(bono)}`);
    if (extra) desglose.push(`Extra ${fmt(extra)}`);
    const notas = this.system.eco !== undefined
      ? [ecoPermitido(dados) ? "Puedes gastar 1 Eco para repetir" : "No se puede repetir con Eco"] : [];
    await this._publicar({
      rolls: [roll], titulo: etiqueta ?? this.name, total: roll.total, dados, usados: indicesUsados(dados),
      modificador: modTotal, dificultad, res: clasificar(dados, roll.total, dificultad),
      regla: reglaDados(dados), desglose, notas
    });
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
    await this._publicar({
      rolls: [roll], titulo: `${this.name} · Atributos (8d10)`, dados: pool,
      notas: ["Reparte estos resultados entre los atributos"]
    });
  }

  /** Ataque con arma: dados + atributo del arma (valor + modificador) + bono. */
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

  /** Fórmula libre de monstruo (ej. 3d10+5). Si es exactamente 3d10 usa la regla de dados del manual. */
  async tirarFormula(nombre, formula) {
    const txt = String(formula || "").toLowerCase().replace(/\s+/g, "").replace(/−/g, "-");
    if (!txt) return ui.notifications.warn("Escribe una fórmula, por ejemplo 3d10+5.");
    if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(txt)) return ui.notifications.warn("Fórmula no válida. Usa dados y números, por ejemplo 3d10+5 o 2d6-1.");
    let total = 0, plano = 0, dados3 = null;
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
        const v = signo * parseInt(cuerpo, 10);
        total += v; plano += v;
        partes.push(fmt(v));
      }
    }
    await this._publicar({
      rolls, titulo: `${this.name} · ${nombre || "Ataque"}`, total, dados: dados3 ?? [],
      usados: dados3 ? indicesUsados(dados3) : null, modificador: dados3 ? plano : null,
      res: dados3 ? clasificar(dados3, total, null) : null, regla: dados3 ? reglaDados(dados3) : "", desglose: [partes.join(" ")]
    });
  }
}
