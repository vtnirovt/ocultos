/** 3d10 cuyo total es el valor CENTRAL (mediana) + un modificador (options.mod). */
export class CentralRoll extends foundry.dice.Roll {
  async _evaluate(options = {}) {
    await super._evaluate(options);
    const d = CentralRoll.valores(this).sort((a, b) => a - b);
    this._total = d[1] + (Number(this.options.mod) || 0);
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

/** Resultados: triple 1, doble 1, no llega, llega, supera, doble 10, triple 10. */
export function clasificar(dados, total, dificultad = null) {
  const c = n => dados.filter(d => d === n).length;
  if (c(1) === 3) return { cls: "triple1", texto: "Triple 1" };
  if (c(10) === 3) return { cls: "triple10", texto: "Triple 10" };
  if (c(1) === 2) return { cls: "doble1", texto: "Doble 1" };
  if (c(10) === 2) return { cls: "doble10", texto: "Doble 10" };
  if (dificultad === null) return null;
  if (total < dificultad) return { cls: "nollega", texto: "No llega" };
  if (total <= dificultad + 5) return { cls: "llega", texto: "Llega" };
  return { cls: "supera", texto: "Supera" };
}
