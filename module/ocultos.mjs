import { CharacterData, MonsterData } from "./data.mjs";
import { OcultosActor } from "./actor.mjs";
import { CentralRoll, OcultosCombatant } from "./rolls.mjs";
import { CharacterSheet, MonsterSheet } from "./sheets.mjs";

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
