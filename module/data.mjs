const { SchemaField, StringField, NumberField, BooleanField, ArrayField } = foundry.data.fields;

export const ATTRS = ["RES", "FUE", "DES", "VOL", "SEN", "MEM", "EMP", "SIG"];
export const ATTR_ICONS = { RES: "🛡️", FUE: "💪", DES: "⚡", VOL: "🌀", SEN: "👁️", MEM: "🧠", EMP: "💗", SIG: "🔇" };
export const TOTAL_PUNTOS = 35;
export const CATEGORIAS = {
  "Melee ligero": { atributo: "Destreza", bono: 4 },
  "Melee pesada": { atributo: "Fuerza", bono: 5 },
  "Media distancia": { atributo: "Destreza", bono: 6 },
  "Distancia": { atributo: "Sentidos", bono: 7 },
  "Área": { atributo: "Voluntad", bono: 8 }
};
export const ATTR_CLAVE = { Destreza: "DES", Fuerza: "FUE", Sentidos: "SEN", Voluntad: "VOL" };

export const mod = v => (v <= 2 ? -2 : v <= 4 ? -1 : v <= 6 ? 0 : v <= 8 ? 1 : 2);
export const fmt = n => (n >= 0 ? "+" : "") + n;

export function estadoVida(v) {
  if (v >= 81) return { label: "Sano", cls: "sano" };
  if (v >= 61) return { label: "Herido Leve 1", cls: "leve1" };
  if (v >= 31) return { label: "Herido Leve 2", cls: "leve2" };
  if (v >= 11) return { label: "Herido Grave 1", cls: "grave1" };
  if (v >= 1) return { label: "Herido Grave 2 / Moribundo", cls: "grave2" };
  return { label: "CK · Muerte", cls: "muerte" };
}

const texto = (initial = "") => new StringField({ required: true, blank: true, initial });
const entero = (initial = 0, min = 0, max = undefined) =>
  new NumberField({ required: true, nullable: false, integer: true, initial, min, max });
const armasField = () => new ArrayField(new SchemaField({ nombre: texto(), categoria: texto("Melee ligero"), icono: texto() }));
const listaTexto = () => new ArrayField(new SchemaField({ texto: texto() }));

export class CharacterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const atributos = {};
    ATTRS.forEach(k => (atributos[k] = entero(0, 0)));
    const lazo = () => new SchemaField({ nombre: texto(), concepto: texto(), lp: entero(0, 0), imagen: texto(), actorId: texto() });
    return {
      jugador: texto(), edad: texto(), raza: texto(), concepto: texto(), imagenCompleta: texto(),
      impronta1: texto(), impronta2: texto(), impronta3: texto(),
      atributos: new SchemaField(atributos),
      asigFijada: new BooleanField({ initial: false }),
      dadosUsados: new BooleanField({ initial: false }),
      dadosPool: new ArrayField(entero(0, 0)),
      dadosAsig: new ArrayField(entero(-1, -1)),
      vida: new SchemaField({ value: entero(100, 0, 100), max: entero(100, 1) }),
      arcanoDescripcion: texto(), arcanoPuntos: entero(3, 0),
      eco: entero(3, 0, 5),
      degradacion: new NumberField({ required: true, nullable: false, integer: false, step: 0.5, initial: 0, min: 0, max: 10 }), exp: entero(0, 0),
      aspecto1: texto(), aspecto2: texto(), aspecto3: texto(), aspecto4: texto(), aspecto5: texto(),
      condiciones: listaTexto(), hitos: listaTexto(),
      diario: new ArrayField(new SchemaField({ fecha: texto(), texto: texto() })),
      historia: texto(),
      lazos: new SchemaField({ lazo1: lazo(), lazo2: lazo(), lazo3: lazo(), lazo4: lazo(), lazo5: lazo() }),
      armas: armasField()
    };
  }

  /** Convierte datos de la versión 1.0.0 (textos) a listas. */
  static migrateData(source) {
    for (const k of ["hitos", "condiciones"]) {
      if (typeof source[k] === "string") source[k] = source[k].split("\n").filter(l => l.trim()).map(t => ({ texto: t }));
    }
    if (typeof source.diario === "string") source.diario = source.diario.trim() ? [{ fecha: "", texto: source.diario }] : [];
    return super.migrateData(source);
  }

  prepareDerivedData() {
    this.mods = {};
    ATTRS.forEach(k => (this.mods[k] = mod(this.atributos[k])));
    this.iniciativa = this.atributos.DES + this.atributos.VOL;
    this.puntosUsados = ATTRS.reduce((s, k) => s + this.atributos[k], 0);
    const d = this.degradacion;
    this.faseDegradacion = d >= 9 ? "Divinización" : d >= 6 ? "Monstrificación" : d > 0 ? "Despertar" : "Sin degradación";
    Object.values(this.lazos).forEach(l => (l.nivel = Math.min(5, Math.floor(l.lp / 100))));
  }
}

export class MonsterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      descripcion: texto(), comoAtaca: texto(),
      vida: new SchemaField({ value: entero(100, 0), max: entero(100, 1) }),
      iniciativa: entero(0, -99),
      usaArmas: new BooleanField({ initial: false }),
      armas: armasField(),
      tiradas: new ArrayField(new SchemaField({ nombre: texto(), formula: texto() }))
    };
  }
}
