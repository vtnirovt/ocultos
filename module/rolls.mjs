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
}

/** Iniciativa: 3d10 central + DES + VOL (o el bono del monstruo). */
export class OcultosCombatant extends foundry.documents.Combatant {
  getInitiativeRoll() {
    const ini = Number(this.actor?.system?.iniciativa) || 0;
    return new CentralRoll("3d10", {}, { mod: ini });
  }
}

/** ¿Se puede gastar un Punto de Eco para repetir? No con triples ni doble 10 (tabla del manual). */
export function ecoPermitido(dados) {
  const c = n => dados.filter(d => d === n).length;
  const triple = new Set(dados).size === 1;
  return !(triple || c(10) === 2);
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
