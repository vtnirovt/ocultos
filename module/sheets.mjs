import { ATTRS, ATTR_ICONS, CATEGORIAS, TOTAL_PUNTOS, estadoVida, fmt, mod } from "./data.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

const FILA_NUEVA = {
  armas: { nombre: "", categoria: "Melee ligero", icono: "" },
  tiradas: { nombre: "", formula: "" },
  hitos: { texto: "" },
  condiciones: { texto: "" },
  diario: { fecha: "", texto: "" }
};

const esc = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const parseExtra = txt => (String(txt || "").replace(/−/g, "-").match(/[+-]?\d+/g) || []).reduce((a, n) => a + parseInt(n, 10), 0);

/** Los cuadros de texto de las listas crecen hacia abajo según el contenido. */
const ajustar = t => { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; };
const ajustarAuto = root => root?.querySelectorAll("textarea.o-auto").forEach(ajustar);

const confirmar = (titulo, html) =>
  foundry.applications.api.DialogV2.confirm({ window: { title: titulo }, content: html, rejectClose: false });

class OcultosSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["ocultos"],
    position: { width: 1000, height: 800 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      cambiarTab: OcultosSheet.onTab,
      editarImagen: OcultosSheet.onEditarImagen,
      addFila: OcultosSheet.onAddFila,
      delFila: OcultosSheet.onDelFila,
      paso: OcultosSheet.onPaso,
      ajusteVida: OcultosSheet.onAjusteVida,
      tirarArma: OcultosSheet.onTirarArma,
      elegirIconoArma: OcultosSheet.onElegirIconoArma,
      tirarLibre: OcultosSheet.onTirarLibre
    }
  };

  tabActiva = "personaje";

  static onTab(event, target) {
    const tab = target.dataset.tab;
    this.tabActiva = tab;
    this.element.querySelectorAll(".o-tab").forEach(s => s.classList.toggle("activa", s.dataset.tab === tab));
    this.element.querySelectorAll(".o-tabs a").forEach(a => a.classList.toggle("activa", a.dataset.tab === tab));
    ajustarAuto(this.element);
  }

  static async onEditarImagen(event, target) {
    const attr = target.dataset.edit;
    const current = foundry.utils.getProperty(this.document._source, attr);
    const FP = foundry.applications.apps.FilePicker.implementation;
    new FP({ type: "image", current, callback: path => this.document.update({ [attr]: path }) }).render(true);
  }

  static async onAddFila(event, target) {
    const lista = target.dataset.lista;
    const filas = this.document.system.toObject()[lista];
    filas.push({ ...FILA_NUEVA[lista] });
    await this.document.update({ [`system.${lista}`]: filas });
  }
  static async onDelFila(event, target) {
    const lista = target.dataset.lista;
    const filas = this.document.system.toObject()[lista];
    filas.splice(Number(target.dataset.index), 1);
    await this.document.update({ [`system.${lista}`]: filas });
  }

  /** Botones -1 / +1 / +5 sobre un campo numérico. */
  static async onPaso(event, target) {
    const { path, delta } = target.dataset;
    const min = target.dataset.min !== undefined ? Number(target.dataset.min) : 0;
    const max = target.dataset.max !== undefined ? Number(target.dataset.max) : Infinity;
    const actual = Number(foundry.utils.getProperty(this.document, path)) || 0;
    await this.document.update({ [path]: Math.max(min, Math.min(max, actual + Number(delta))) });
  }

  /** Sumar o restar vida con el valor escrito en el campo de cantidad. */
  static async onAjusteVida(event, target) {
    const input = this.element.querySelector(".o-vida-delta");
    const monto = Math.abs(parseInt(input?.value, 10) || 0);
    if (!monto) return;
    const v = this.document.system.vida;
    const nuevo = Math.max(0, Math.min(v.max, v.value + Number(target.dataset.signo) * monto));
    await this.document.update({ "system.vida.value": nuevo });
  }

  /** Elige el icono de un arma en la galería de archivos de Foundry. */
  static async onElegirIconoArma(event, target) {
    const i = Number(target.dataset.index);
    const armas = this.document.system.toObject().armas;
    if (!armas[i]) return;
    const FP = foundry.applications.apps.FilePicker.implementation;
    new FP({
      type: "image", current: armas[i].icono || "icons/weapons",
      callback: path => { armas[i].icono = path; this.document.update({ "system.armas": armas }); }
    }).render(true);
  }

  static async onTirarArma(event, target) { await this.document.atacar(Number(target.dataset.index)); }
  static async onTirarLibre(event, target) {
    const t = this.document.system.tiradas[Number(target.dataset.index)];
    if (t) await this.document.tirarFormula(t.nombre, t.formula);
  }

  /** Las listas se guardan enteras: sus campos no tienen "name". */
  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelectorAll("textarea.o-auto").forEach(t => t.addEventListener("input", () => ajustar(t)));
    ajustarAuto(this.element);
    this.element.querySelectorAll("div[data-lista]").forEach(cont => {
      cont.addEventListener("change", ev => {
        ev.stopPropagation();
        const filas = Array.from(cont.querySelectorAll(".fila"), f => {
          const o = {};
          f.querySelectorAll("[data-campo]").forEach(i => (o[i.dataset.campo] = i.value));
          return o;
        });
        this.document.update({ [`system.${cont.dataset.lista}`]: filas });
      });
    });
  }

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const sys = this.document.system;
    const pct = Math.max(0, Math.min(100, (sys.vida.value / Math.max(1, sys.vida.max)) * 100));
    Object.assign(ctx, {
      actor: this.document, system: sys, editable: this.isEditable, esGM: game.user.isGM,
      tabs: { [this.tabActiva]: true },
      vidaPct: Math.round(pct), vidaEstado: estadoVida(pct),
      armas: sys.armas.map((a, index) => {
        const cat = CATEGORIAS[a.categoria] ?? CATEGORIAS["Melee ligero"];
        return {
          index, nombre: a.nombre, icono: a.icono, atributo: cat.atributo, bono: cat.bono,
          opciones: Object.keys(CATEGORIAS).map(k => ({ k, sel: k === a.categoria }))
        };
      })
    });
    return ctx;
  }
}

export class CharacterSheet extends OcultosSheet {
  static DEFAULT_OPTIONS = {
    actions: {
      toggleEco: CharacterSheet.onToggleEco,
      elegirImagenLazo: CharacterSheet.onElegirImagenLazo,
      elegirActorLazo: CharacterSheet.onElegirActorLazo,
      quitarImagenLazo: CharacterSheet.onQuitarImagenLazo,
      marcarAtributo: CharacterSheet.onMarcarAtributo,
      marcarImpronta: CharacterSheet.onMarcarImpronta,
      tirarAtributo: CharacterSheet.onTirarAtributo,
      tirarSeleccion: CharacterSheet.onTirarSeleccion,
      quitarImagenCompleta: CharacterSheet.onQuitarImagenCompleta,
      ajustarLp: CharacterSheet.onAjustarLp,
      tirarAtributos: CharacterSheet.onTirarAtributos,
      fijarAtributos: CharacterSheet.onFijarAtributos,
      reiniciarAtributos: CharacterSheet.onReiniciarAtributos,
      elegirDado: CharacterSheet.onElegirDado,
      quitarDado: CharacterSheet.onQuitarDado
    }
  };
  static PARTS = { form: { template: "systems/ocultos/templates/character.hbs" } };

  dadoSel = null;
  selAttrs = new Set();
  selImps = new Set();
  extraTxt = "";

  /* ---------- Tiradas desde la ficha ---------- */
  _resumen() {
    const a = ATTRS.filter(k => this.selAttrs.has(k));
    const i = this.selImps.size;
    return (a.length ? a.join(" + ") : "Sin atributo") + (i ? ` · ${i} impronta${i > 1 ? "s" : ""}` : "");
  }
  _refrescarMarcas() {
    this.element.querySelectorAll(".o-attr[data-key]").forEach(c => {
      const on = this.selAttrs.has(c.dataset.key);
      c.classList.toggle("sel", on);
      const m = c.querySelector(".o-mark");
      if (m) { m.classList.toggle("on", on); m.textContent = on ? "✓" : ""; }
    });
    this.element.querySelectorAll(".o-impronta .o-mark").forEach(m => {
      const on = this.selImps.has(Number(m.dataset.n));
      m.classList.toggle("on", on);
      m.textContent = on ? "✓" : "";
    });
    const r = this.element.querySelector(".o-resumen");
    if (r) r.textContent = this._resumen();
  }
  static onMarcarAtributo(event, target) {
    const k = target.dataset.key;
    this.selAttrs.has(k) ? this.selAttrs.delete(k) : this.selAttrs.add(k);
    this._refrescarMarcas();
  }
  static onMarcarImpronta(event, target) {
    const n = Number(target.dataset.n);
    this.selImps.has(n) ? this.selImps.delete(n) : this.selImps.add(n);
    this._refrescarMarcas();
  }
  /** Clic en un atributo: lo tira al instante (con las improntas marcadas y el extra). */
  static async onTirarAtributo(event, target) {
    await this.document.tirar({ atributos: [target.dataset.key], improntas: [...this.selImps].sort(), extra: parseExtra(this.extraTxt) });
  }
  /** Botón Tirar 3d10: atributos e improntas marcados. */
  static async onTirarSeleccion() {
    await this.document.tirar({ atributos: ATTRS.filter(k => this.selAttrs.has(k)), improntas: [...this.selImps].sort(), extra: parseExtra(this.extraTxt) });
  }

  static async onQuitarImagenCompleta() { await this.document.update({ "system.imagenCompleta": "" }); }

  /* ---------- Imagen de los lazos ---------- */
  static async onElegirImagenLazo(event, target) {
    const key = target.dataset.key;
    const FP = foundry.applications.apps.FilePicker.implementation;
    new FP({
      type: "image", current: this.document.system.lazos[key].imagen || "",
      callback: path => this.document.update({ [`system.lazos.${key}.imagen`]: path, [`system.lazos.${key}.actorId`]: "" })
    }).render(true);
  }
  /** Usa el avatar de otra ficha (se mantiene actualizado si esa ficha cambia de avatar). */
  static async onElegirActorLazo(event, target) {
    const key = target.dataset.key;
    const actores = game.actors.filter(a => a.id !== this.document.id && a.testUserPermission(game.user, "LIMITED"));
    if (!actores.length) return ui.notifications.warn("No hay otras fichas que puedas ver.");
    const content = `<div class="ocultos-dialogo"><label>Ficha</label>
      <select name="actor">${actores.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select></div>`;
    const data = await foundry.applications.api.DialogV2.prompt({
      window: { title: "Usar el avatar de una ficha" }, content, rejectClose: false,
      ok: { label: "Usar", callback: (ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object }
    });
    const a = data?.actor ? game.actors.get(data.actor) : null;
    if (!a) return;
    const cambios = { [`system.lazos.${key}.actorId`]: a.id, [`system.lazos.${key}.imagen`]: a.img };
    if (!this.document.system.lazos[key].nombre) cambios[`system.lazos.${key}.nombre`] = a.name;
    await this.document.update(cambios);
  }
  static async onQuitarImagenLazo(event, target) {
    const key = target.dataset.key;
    await this.document.update({ [`system.lazos.${key}.imagen`]: "", [`system.lazos.${key}.actorId`]: "" });
  }

  /* ---------- Eco / Lazos ---------- */
  static async onToggleEco(event, target) {
    const n = Number(target.dataset.index);
    const eco = this.document.system.eco;
    await this.document.update({ "system.eco": eco >= n ? n - 1 : n });
  }
  static async onAjustarLp(event, target) {
    const key = target.dataset.key;
    const input = target.closest(".o-lazo").querySelector(".o-lp-monto");
    const monto = Math.abs(parseInt(input.value, 10) || 0);
    if (!monto) return;
    const actual = this.document.system.lazos[key].lp;
    await this.document.update({ [`system.lazos.${key}.lp`]: Math.max(0, actual + Number(target.dataset.signo) * monto) });
  }

  /* ---------- Asignación de atributos (35 puntos o 8d10) ---------- */
  static async onTirarAtributos() {
    const ok = await confirmar("Tirar 8d10", "<p>Solo puedes tirar los 8d10 <b>una vez</b>. ¿Tirar ahora?</p>");
    if (ok) await this.document.tirarDadosAtributos();
  }
  static onElegirDado(event, target) {
    const i = Number(target.dataset.idx);
    this.dadoSel = this.dadoSel === i ? null : i;
    this.render();
  }
  static async onQuitarDado(event, target) {
    const s = this.document.system;
    const asig = ATTRS.map((k, i) => s.dadosAsig[i] ?? -1);
    asig[ATTRS.indexOf(target.dataset.key)] = -1;
    await this._guardarAsignacion(asig);
  }
  async _asignar(idx, key) {
    const s = this.document.system;
    if (!(s.dadosUsados && !s.asigFijada)) return;
    const asig = ATTRS.map((k, i) => s.dadosAsig[i] ?? -1).map(v => (v === idx ? -1 : v));
    asig[ATTRS.indexOf(key)] = idx;
    this.dadoSel = null;
    await this._guardarAsignacion(asig);
  }
  async _guardarAsignacion(asig) {
    const pool = this.document.system.dadosPool;
    const atributos = Object.fromEntries(ATTRS.map((k, i) => [k, asig[i] >= 0 ? pool[asig[i]] : 0]));
    await this.document.update({ "system.dadosAsig": asig, "system.atributos": atributos });
  }
  static async onFijarAtributos() {
    const s = this.document.system;
    const vals = ATTRS.map(k => s.atributos[k]);
    let aviso = "";
    if (s.dadosUsados) {
      if (!ATTRS.every((k, i) => (s.dadosAsig[i] ?? -1) >= 0)) return ui.notifications.warn("Asigna los 8 resultados de los dados antes de guardar.");
    } else {
      if (vals.some(v => v < 1)) return ui.notifications.warn("Cada atributo debe tener al menos 1 punto.");
      const total = vals.reduce((a, b) => a + b, 0);
      if (total > TOTAL_PUNTOS) return ui.notifications.warn(`Te pasaste de ${TOTAL_PUNTOS} puntos (llevas ${total}).`);
      if (total < TOTAL_PUNTOS) aviso = `<p>Te quedan ${TOTAL_PUNTOS - total} puntos sin repartir y se perderán.</p>`;
    }
    const ok = await confirmar("Fijar atributos", `${aviso}<p>Al guardar, los atributos quedan fijados y solo el director de juego podrá habilitarlos de nuevo. ¿Continuar?</p>`);
    if (ok) await this.document.update({ "system.asigFijada": true });
  }
  static async onReiniciarAtributos() {
    if (!game.user.isGM) return;
    const ok = await confirmar("Reiniciar atributos", "<p>Esto reinicia todos los atributos a 0 y habilita de nuevo la tirada de 8d10 y el reparto de puntos. ¿Continuar?</p>");
    if (!ok) return;
    await this.document.update({
      "system.atributos": Object.fromEntries(ATTRS.map(k => [k, 0])),
      "system.asigFijada": false, "system.dadosUsados": false, "system.dadosPool": [], "system.dadosAsig": []
    });
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const extra = this.element.querySelector(".o-extra-input");
    if (extra) {
      extra.addEventListener("input", e => (this.extraTxt = e.target.value));
      extra.addEventListener("change", e => e.stopPropagation());
    }
    this.element.querySelectorAll(".o-chip").forEach(c =>
      c.addEventListener("dragstart", ev => ev.dataTransfer.setData("text/plain", c.dataset.idx)));
    this.element.querySelectorAll(".o-attr[data-key]").forEach(card => {
      card.addEventListener("dragover", ev => ev.preventDefault());
      card.addEventListener("drop", ev => {
        ev.preventDefault();
        const idx = Number(ev.dataTransfer.getData("text/plain"));
        if (!Number.isNaN(idx)) this._asignar(idx, card.dataset.key);
      });
      card.addEventListener("click", ev => {
        if (this.dadoSel !== null && !ev.target.closest("button")) this._asignar(this.dadoSel, card.dataset.key);
      });
    });
  }

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const s = this.document.system;
    const fijada = s.asigFijada;
    const modoDados = s.dadosUsados && !fijada;
    const hayValores = ATTRS.some(k => s.atributos[k] > 0);
    const asig = ATTRS.map((k, i) => s.dadosAsig[i] ?? -1);
    const ocupados = asig.filter(v => v >= 0);
    Object.assign(ctx, {
      fijada, modoDados, bloqueado: !game.user.isGM && (fijada || modoDados),
      puedeTirar: !s.dadosUsados && !hayValores, puedeFijar: modoDados || hayValores,
      puntosUsados: s.puntosUsados, puntosLibres: Math.max(0, TOTAL_PUNTOS - s.puntosUsados),
      sobrePuntos: s.puntosUsados > TOTAL_PUNTOS, totalPuntos: TOTAL_PUNTOS,
      textoAsig: fijada
        ? (game.user.isGM ? "Atributos fijados (como director puedes editarlos)." : "Atributos fijados. Solo el director de juego puede habilitarlos de nuevo.")
        : modoDados ? "Asigna cada resultado de los dados a un atributo: arrástralo, o tócalo y luego toca el atributo."
        : "Reparte 35 puntos entre los 8 atributos (mínimo 1 cada uno), o tira 8d10 una sola vez y asigna los resultados.",
      // Sin imagen por defecto: se ignora el icono genérico de Foundry.
      imagenCompleta: /mystery-man\.svg$/i.test(s.imagenCompleta ?? "") ? "" : (s.imagenCompleta ?? "").trim(),
      puedeRodar: !modoDados, resumen: this._resumen(), extraTxt: this.extraTxt,
      improntas: [1, 2, 3].map(n => ({ n, texto: s[`impronta${n}`], sel: this.selImps.has(n) })),
      atributos: ATTRS.map((k, i) => ({
        key: k, icon: ATTR_ICONS[k], value: s.atributos[k], sel: this.selAttrs.has(k),
        mod: s.atributos[k] > 0 ? fmt(mod(s.atributos[k])) : "—",
        asignado: modoDados && asig[i] >= 0
      })),
      chips: s.dadosPool.map((v, i) => ({ v, i, sel: this.dadoSel === i })).filter(o => !ocupados.includes(o.i)),
      eco: [1, 2, 3, 4, 5].map(n => ({ n, on: s.eco >= n, extra: n > 3 })),
      lazos: [1, 2, 3, 4, 5].map(i => {
        const l = s.lazos[`lazo${i}`];
        const ficha = l.actorId ? game.actors.get(l.actorId) : null;
        return { key: `lazo${i}`, nombre: l.nombre, concepto: l.concepto, lp: l.lp, nivel: l.nivel,
          imagen: ficha?.img || l.imagen, deFicha: !!ficha,
          hearts: [1, 2, 3, 4, 5].map(h => h <= l.nivel) };
      })
    });
    return ctx;
  }
}

export class MonsterSheet extends OcultosSheet {
  static PARTS = { form: { template: "systems/ocultos/templates/monster.hbs" } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    ctx.tiradas = this.document.system.tiradas.map((t, index) => ({ index, nombre: t.nombre, formula: t.formula }));
    return ctx;
  }
}
