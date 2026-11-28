import { CharacterData, MonsterData, ATTRS } from "./data.mjs";
import { OcultosActor } from "./actor.mjs";
import { CentralRoll, OcultosCombatant } from "./rolls.mjs";
import { CharacterSheet, MonsterSheet } from "./sheets.mjs";
import { montarPanel, repintarPaneles } from "./chatpanel.mjs";
import { revisarAviso } from "./combate.mjs";

Hooks.once("init", () => {
  CONFIG.Actor.documentClass = OcultosActor;
  CONFIG.Actor.dataModels = { pj: CharacterData, npc: CharacterData, monstruo: MonsterData };
  CONFIG.Dice.rolls.push(CentralRoll);
  CONFIG.Combatant.documentClass = OcultosCombatant;
  CONFIG.Combat.initiative = { formula: "3d10", decimals: 0 };

  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "ocultos", CharacterSheet, {
    types: ["pj", "npc"], makeDefault: true, label: "Ficha OCULTOS"
  });
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "ocultos", MonsterSheet, {
    types: ["monstruo"], makeDefault: true, label: "Ficha de monstruo"
  });
});

// Panel de tirada integrado en el chat.
Hooks.on("renderChatLog", (app, element) => montarPanel(app, element));
for (const h of ["createActor", "updateActor", "deleteActor"]) Hooks.on(h, () => repintarPaneles());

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
