import { ATTRS, ATTR_ICONS, CATEGORIAS, estadoVida, fmt } from "./data.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

const FILA_NUEVA = {
  armas: { nombre: "", categoria: "Melee ligero" },
  tiradas: { nombre: "", formula: "" }
};

class OcultosSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["ocultos"],
    position: { width: 900, height: 780 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      tab: OcultosSheet.onTab,
      addFila: OcultosSheet.onAddFila,
      delFila: OcultosSheet.onDelFila,
      tirarDialogo: OcultosSheet.onTirarDialogo,
      tirarArma: OcultosSheet.onTirarArma,
      tirarLibre: OcultosSheet.onTirarLibre
    }
  };

  tabActiva = "personaje";

  static async onTab(event, target) { this.tabActiva = target.dataset.tab; this.render(); }
  static async onTirarDialogo() { await this.document.dialogoTirada(); }
  static async onTirarArma(event, target) { await this.document.atacar(Number(target.dataset.index)); }
  static async onTirarLibre(event, target) {
    const t = this.document.system.tiradas[Number(target.dataset.index)];
    if (t) await this.document.tirarFormula(t.nombre, t.formula);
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

  /** Las listas (armas, tiradas) se guardan enteras: sus campos no tienen "name". */
  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelectorAll("[data-lista]").forEach(cont => {
      if (cont.tagName === "BUTTON") return;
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
      actor: this.document, system: sys, editable: this.isEditable,
      tabs: { [this.tabActiva]: true },
      vidaPct: Math.round(pct), vidaEstado: estadoVida(pct),
      armas: sys.armas.map((a, index) => {
        const cat = CATEGORIAS[a.categoria] ?? CATEGORIAS["Melee ligero"];
        return {
          index, nombre: a.nombre, atributo: cat.atributo, bono: cat.bono,
          opciones: Object.keys(CATEGORIAS).map(k => ({ k, sel: k === a.categoria }))
        };
      })
    });
    return ctx;
  }
}

export class CharacterSheet extends OcultosSheet {
  static PARTS = { form: { template: "systems/ocultos/templates/character.hbs" } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const sys = this.document.system;
    ctx.atributos = ATTRS.map(k => ({ key: k, icon: ATTR_ICONS[k], value: sys.atributos[k], mod: fmt(sys.mods[k]) }));
    ctx.lazos = [1, 2, 3, 4, 5].map(i => {
      const l = sys.lazos[`lazo${i}`];
      return { key: `lazo${i}`, nombre: l.nombre, concepto: l.concepto, lp: l.lp, nivel: l.nivel,
        hearts: [1, 2, 3, 4, 5].map(h => h <= l.nivel) };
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
