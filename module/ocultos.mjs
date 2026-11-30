import { CharacterData, MonsterData, ATTRS } from "./data.mjs";
import { OcultosActor } from "./actor.mjs";
import { CentralRoll, OcultosCombatant } from "./rolls.mjs";
import { CharacterSheet, MonsterSheet } from "./sheets.mjs";
import { abrirPanel, insertarBotones, botonesFlotantesSiHaceFalta } from "./panels.mjs";
import { repintarCalculadoras } from "./calc.mjs";
import { revisarAviso, etiquetarTracker } from "./combate.mjs";
import { iniciarEfectos } from "./efectos.mjs";
import { iniciarTarjetasGenericas } from "./chatroll.mjs";

Hooks.once("init", () => {
  CONFIG.Actor.documentClass = OcultosActor;
  CONFIG.Actor.dataModels = { pj: CharacterData, npc: CharacterData, monstruo: MonsterData };
  CONFIG.Dice.rolls.push(CentralRoll);
  CONFIG.Combatant.documentClass = OcultosCombatant;
  CONFIG.Combat.initiative = { formula: "3d10", decimals: 0 };

  game.settings.register("ocultos", "tema", {
    name: "Tema visual OCULTOS",
    hint: "Aplica los colores y tipografías del sistema a la interfaz de Foundry (solo en tu navegador).",
    scope: "client", config: true, type: Boolean, default: true,
    onChange: v => document.body.classList.toggle("ocultos-tema", v)
  });

  game.settings.register("ocultos", "efectos", {
    name: "Efectos de pantalla en las tiradas",
    hint: "Llamas y sangre en un Caos, brillo rojo en una Pifia, verde en un Éxito y luz dorada en un Milagro (solo en tu navegador).",
    scope: "client", config: true, type: Boolean, default: true
  });

  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "ocultos", CharacterSheet, {
    types: ["pj", "npc"], makeDefault: true, label: "Ficha OCULTOS"
  });
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "ocultos", MonsterSheet, {
    types: ["monstruo"], makeDefault: true, label: "Ficha de monstruo"
  });
});

// Pestañitas de la barra lateral: calculadora, tabla de dificultades y herramientas (director).
Hooks.on("renderSidebar", (app, element) => insertarBotones(element));
for (const h of ["createActor", "updateActor", "deleteActor"]) Hooks.on(h, () => repintarCalculadoras());

// Los jugadores solo pueden crear fichas de personaje.
Hooks.on("preCreateActor", actor => {
  if (game.user.isGM) return;
  if (actor.type !== "pj") {
    ui.notifications.warn("Solo el director de juego puede crear NPC o monstruos.");
    return false;
  }
});

// Atributos fijados: solo el director puede cambiarlos.
Hooks.on("preUpdateActor", (actor, changes) => {
  // La EXP solo la puede cambiar el director.
  if (!game.user.isGM && changes.system?.exp !== undefined && Number(changes.system.exp) !== actor.system?.exp) {
    ui.notifications.warn("Solo el director de juego puede modificar la EXP.");
    return false;
  }
  if (game.user.isGM || !actor.system?.asigFijada) return;
  const sys = changes.system;
  if (!sys) return;
  const cambiaAttr = ATTRS.some(k => sys.atributos?.[k] !== undefined && Number(sys.atributos[k]) !== actor.system.atributos[k]);
  const cambiaAsig = ["dadosPool", "dadosAsig"].some(k => sys[k] !== undefined && JSON.stringify(sys[k]) !== JSON.stringify(actor.system[k]));
  const cambiaFlags = ["dadosUsados", "asigFijada"].some(k => sys[k] !== undefined && sys[k] !== actor.system[k]);
  if (cambiaAttr || cambiaAsig || cambiaFlags) {
    ui.notifications.warn("Tus atributos están fijados. Solo el director puede habilitarlos de nuevo.");
    return false;
  }
});

// Aviso de iniciativa pendiente para los jugadores.
for (const h of ["createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant"]) {
  Hooks.on(h, () => revisarAviso());
}
Hooks.once("ready", () => revisarAviso());

Hooks.once("ready", () => {
  document.body.classList.toggle("ocultos-tema", game.settings.get("ocultos", "tema"));
  game.ocultos = { abrirPanel };
  insertarBotones(ui.sidebar?.element);
  setTimeout(botonesFlotantesSiHaceFalta, 1500);
});

iniciarEfectos();
iniciarTarjetasGenericas();
Hooks.on("renderCombatTracker", (app, html) => etiquetarTracker(app, html));
