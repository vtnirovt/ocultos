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

  async _publicar({ rolls, ...datos }) {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      rolls, content: tarjetaTirada(datos), sound: CONFIG.sounds.dice,
      flags: { ocultos: { cls: datos.res?.cls ?? null } }
    });
  }

  /** Tirada estándar: dados + valor del atributo + modificador del atributo + bonos. */
  async tirar({ titulo = null, subtitulo = [], atributos = [], improntas = [], extra = 0, bono = 0, armaTxt = null, icono = null } = {}) {
    const mods = this.system.mods ?? {};
    const atr = this.system.atributos ?? {};
    const detalleAtr = atributos.map(k => ({ k, v: atr[k] ?? 0, m: mods[k] ?? 0 }));
    const modAtr = detalleAtr.reduce((s, o) => s + o.v + o.m, 0);
    const nombresImp = improntas.map(n => (this.system[`impronta${n}`] ?? "").trim() || `Impronta ${n}`);
    const modTotal = modAtr + improntas.length * 3 + extra + bono;
    const roll = new CentralRoll("3d10", {}, { mod: modTotal });
    await roll.evaluate();
    const dados = CentralRoll.valores(roll);
    const res = clasificar(dados, roll.total, null);
    const esPJ = this.system.eco !== undefined;
    await this._publicar({
      rolls: [roll], icono,
      titulo: titulo ?? (atributos.length ? atributos.join(" + ") : "Tirada de 3d10"),
      subtitulo: subtitulo.length ? subtitulo : nombresImp,
      total: roll.total, modificador: modTotal,
      atributos: detalleAtr, improntas: nombresImp, extra: extra || null, arma: armaTxt,
      dados, usados: indicesUsados(dados), res, regla: reglaDados(dados),
      aspecto: esPJ ? (["doble10", "triple10"].includes(res?.cls) ? "Ganas un aspecto temporal" : "No ganas aspecto temporal") : null,
      eco: esPJ ? (ecoPermitido(dados) ? "Puedes gastar 1 Eco para repetir" : "No se puede repetir con Eco") : null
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
      rolls: [roll], titulo: "Atributos (8d10)", subtitulo: ["Reparte estos resultados entre los atributos"], dados: pool
    });
  }

  /** Ataque con arma: dados + atributo del arma (valor + modificador) + bono. */
  async atacar(index) {
    const a = this.system.armas[index];
    if (!a) return;
    const cat = CATEGORIAS[a.categoria] ?? CATEGORIAS["Melee ligero"];
    const clave = ATTR_CLAVE[cat.atributo];
    await this.tirar({
      titulo: a.nombre || "Arma", subtitulo: ["Ataque con arma"],
      atributos: this.system.mods ? [clave] : [], bono: cat.bono, armaTxt: `${a.categoria} ${fmt(cat.bono)}`, icono: a.icono || null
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
      rolls, titulo: nombre || "Ataque", subtitulo: [formula.trim()], total,
      modificador: dados3 ? plano : null, filas: dados3 ? [] : [{ etq: "Detalle", val: partes.join(" ") }],
      dados: dados3 ?? [], usados: dados3 ? indicesUsados(dados3) : null,
      res: dados3 ? clasificar(dados3, total, null) : null, regla: dados3 ? reglaDados(dados3) : ""
    });
  }
}
