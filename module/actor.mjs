import { ATTRS, CATEGORIAS, ATTR_CLAVE, fmt } from "./data.mjs";
import { CentralRoll, clasificar } from "./rolls.mjs";

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const { ChatMessage } = foundry.documents;
const { Roll } = foundry.dice;

export class OcultosActor extends foundry.documents.Actor {
  async _publicar(rolls, etiqueta, total, res, detalle) {
    const content = `<div class="ocultos-tirada">
      <div class="ot-titulo">${esc(etiqueta)}</div>
      <div class="ot-total">${total}${res ? ` <span class="ot-res ${res.cls}">${res.texto}</span>` : ""}</div>
      <div class="ot-detalle">${esc(detalle)}</div></div>`;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      rolls, content, sound: CONFIG.sounds.dice
    });
  }

  /** Tirada estándar: 3d10 central + mods. */
  async tirar({ etiqueta, atributos = [], improntas = 0, extra = 0, bono = 0, dificultad = null } = {}) {
    const mods = this.system.mods ?? {};
    const modAtr = atributos.reduce((s, k) => s + (mods[k] ?? 0), 0);
    const roll = new CentralRoll("3d10", {}, { mod: modAtr + improntas * 3 + extra + bono });
    await roll.evaluate();
    const dados = CentralRoll.valores(roll);
    const central = [...dados].sort((a, b) => a - b)[1];
    const partes = [`Dados ${dados.join(", ")} → central ${central}`];
    if (atributos.length) partes.push(`Atributos ${fmt(modAtr)} (${atributos.join(", ")})`);
    if (improntas) partes.push(`Improntas ${fmt(improntas * 3)}`);
    if (bono) partes.push(`Arma ${fmt(bono)}`);
    if (extra) partes.push(`Extra ${fmt(extra)}`);
    if (dificultad !== null) partes.push(`Dificultad ${dificultad}`);
    await this._publicar([roll], etiqueta ?? this.name, roll.total, clasificar(dados, roll.total, dificultad), partes.join(" | "));
  }

  /** Diálogo de la calculadora (atributos, improntas, extra, dificultad). */
  async dialogoTirada() {
    const { DialogV2 } = foundry.applications.api;
    const s = this.system;
    const attrs = ATTRS.map(k => `<label class="ck"><input type="checkbox" name="a_${k}"> ${k} (${fmt(s.mods[k])})</label>`).join("");
    const imps = [1, 2, 3].map(n => `<label class="ck"><input type="checkbox" name="i_${n}"> ${esc(s[`impronta${n}`] || "Impronta " + n)} (+3)</label>`).join("");
    const content = `<div class="ocultos-dialogo">
      <div class="ck-grid">${attrs}</div><div class="ck-col">${imps}</div>
      <label>Modificador extra <input type="text" name="extra" placeholder="+1 -2"></label>
      <label>Dificultad (opcional) <input type="number" name="dificultad"></label></div>`;
    const data = await DialogV2.prompt({
      window: { title: `Tirada · ${this.name}` }, content, rejectClose: false,
      ok: { label: "Tirar", callback: (ev, button) => new foundry.applications.ux.FormDataExtended(button.form).object }
    });
    if (!data) return;
    const on = v => v === true || v === "on";
    const extra = (String(data.extra || "").replace(/−/g, "-").match(/[+-]?\d+/g) || []).reduce((a, n) => a + parseInt(n, 10), 0);
    const dif = data.dificultad === "" || data.dificultad == null ? null : Number(data.dificultad);
    await this.tirar({
      atributos: ATTRS.filter(k => on(data[`a_${k}`])),
      improntas: [1, 2, 3].filter(n => on(data[`i_${n}`])).length,
      extra, dificultad: Number.isNaN(dif) ? null : dif
    });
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
        if (n === 3 && caras === 10) { dados3 = res; valor = [...res].sort((a, b) => a - b)[1]; }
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
