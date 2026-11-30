import { tarjetaTirada } from "./tarjeta.mjs";

export const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Valor de una tirada general de 3d10 según el manual:
 *  - cualquier triple: se suman los tres dados;
 *  - doble de 6 a 9: se suman los dobles;
 *  - resto (incluye dobles de 1 a 5 y doble 10): valor central.
 */
export function valorDados(dados) {
  const orden = [...dados].sort((a, b) => a - b);
  if (orden[0] === orden[2]) return orden[0] + orden[1] + orden[2];
  const par = orden[0] === orden[1] ? orden[0] : orden[1] === orden[2] ? orden[1] : null;
  if (par !== null && par >= 6 && par <= 9) return par * 2;
  return orden[1];
}

export function reglaDados(dados) {
  const orden = [...dados].sort((a, b) => a - b);
  if (orden[0] === orden[2]) return "triple: se suman los tres dados";
  const par = orden[0] === orden[1] ? orden[0] : orden[1] === orden[2] ? orden[1] : null;
  if (par !== null && par >= 6 && par <= 9) return "doble: se suman los dobles";
  return "valor central";
}

/** Posiciones de los dados que cuentan para el valor (para resaltarlos en la tarjeta). */
export function indicesUsados(d) {
  if (d.length !== 3) return new Set(d.map((_, i) => i));
  const o = [...d].sort((a, b) => a - b);
  if (o[0] === o[2]) return new Set([0, 1, 2]);
  const par = o[0] === o[1] ? o[0] : o[1] === o[2] ? o[1] : null;
  if (par !== null && par >= 6 && par <= 9) return new Set(d.map((v, i) => (v === par ? i : -1)).filter(i => i >= 0));
  return new Set([d.indexOf(o[1])]);
}

/** ¿Se puede gastar un Punto de Eco para repetir? No con triples ni doble 10 (tabla del manual). */
export function ecoPermitido(dados) {
  const triple = new Set(dados).size === 1;
  return !(triple || dados.filter(d => d === 10).length === 2);
}

/** Resultados: triple 1, doble 1, no llega, llega, supera, doble 10, triple 10. */
export function clasificar(dados, total, dificultad = null) {
  const c = n => dados.filter(d => d === n).length;
  if (c(1) === 3) return { cls: "triple1", texto: "Triple 1 · Caos" };
  if (c(10) === 3) return { cls: "triple10", texto: "Triple 10 · Milagro", nota: "Ganas un aspecto temporal" };
  if (c(1) === 2) return { cls: "doble1", texto: "Doble 1 · Pifia" };
  if (c(10) === 2) return { cls: "doble10", texto: "Doble 10 · Éxito", nota: "Ganas un aspecto temporal" };
  if (dificultad === null) return null;
  if (total < dificultad) return { cls: "nollega", texto: "No llega" };
  if (total <= dificultad + 5) return { cls: "llega", texto: "Llega" };
  return { cls: "supera", texto: "Supera" };
}

/** 3d10 cuyo total es el valor de dados del manual + un modificador (options.mod). */
export class CentralRoll extends foundry.dice.Roll {
  async _evaluate(options = {}) {
    await super._evaluate(options);
    this._total = valorDados(CentralRoll.valores(this)) + (Number(this.options.mod) || 0);
    return this;
  }
  static valores(roll) {
    return roll.dice[0].results.filter(r => r.active !== false).map(r => r.result);
  }
  /** Misma tarjeta para las tiradas de 3d10 que crea Foundry (iniciativa, /r 3d10). */
  async render({ flavor, template, isPrivate = false } = {}) {
    if (isPrivate) return super.render({ flavor, template, isPrivate });
    if (!this._evaluated) await this.evaluate();
    const o = this.options ?? {};
    const dados = CentralRoll.valores(this);
    const res = clasificar(dados, this.total, null);
    return tarjetaTirada({
      titulo: o.titulo ?? "Tirada de 3d10", subtitulo: o.subtitulo ?? [],
      total: this.total, modificador: Number(o.mod) || 0, atributos: o.atributos ?? [],
      dados, usados: indicesUsados(dados), res, regla: reglaDados(dados),
      aspecto: ["doble10", "triple10"].includes(res?.cls) ? "Ganas un aspecto temporal" : "No ganas aspecto temporal",
      eco: ecoPermitido(dados) ? "Puedes gastar 1 Eco para repetir" : "No se puede repetir con Eco"
    });
  }
}

/**
 * Iniciativa: 3d10 (regla del manual) + DES + VOL (o el bono del monstruo).
 * Los PJ nunca cuentan como NPC; los NPC y los monstruos sí (para «Lanzar NPC» del Combat Tracker).
 */
export class OcultosCombatant extends foundry.documents.Combatant {
  get isNPC() { return this.actor?.type !== "pj"; }

  getInitiativeRoll() {
    const s = this.actor?.system ?? {};
    const atributos = s.atributos ? [{ k: "DES", v: s.atributos.DES }, { k: "VOL", v: s.atributos.VOL }] : [];
    return new CentralRoll("3d10", {}, { mod: Number(s.iniciativa) || 0, titulo: "Iniciativa", atributos });
  }
}

/** Tirada de prueba del director: 3d10 con dados forzados (para ver tarjetas y efectos). */
export async function tiradaPrueba(dados, nombre) {
  const roll = new CentralRoll("3d10", {}, { mod: 0, titulo: `Prueba · ${nombre}`, subtitulo: ["Dados de prueba"] });
  await roll.evaluate();
  roll.dice[0].results = dados.map(v => ({ result: v, active: true }));
  roll._total = valorDados(dados);
  await roll.toMessage({ speaker: foundry.documents.ChatMessage.getSpeaker() });
}
