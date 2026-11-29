

function combateActivo() {
  return game.combats?.find(c => c.active) ?? game.combat ?? null;
}

/** Aviso en pantalla del jugador cuando su personaje tiene la iniciativa pendiente. */
export function revisarAviso() {
  document.getElementById("ocultos-banner")?.remove();
  if (game.user.isGM) return;
  const combat = combateActivo();
  if (!combat) return;
  const pend = combat.combatants.filter(c => c.initiative === null && c.actor?.type === "pj" && c.actor.isOwner);
  if (!pend.length) return;
  const div = document.createElement("div");
  div.id = "ocultos-banner";
  div.className = "ocultos-banner";
  div.innerHTML = `<span>⚔ ¡Es tu turno de tirar iniciativa!</span><button type="button">Tirar ahora</button>`;
  div.querySelector("button").addEventListener("click", async () => {
    div.remove();
    await combat.rollInitiative([pend[0].id]);
  });
  document.body.append(div);
}

/** En la pestaña Combate de Foundry, marca cada combatiente como PJ, NPC o Monstruo. */
export function etiquetarTracker(app, html) {
  const root = html instanceof HTMLElement ? html : app?.element;
  if (!root) return;
  const todos = (game.combats?.contents ?? []).flatMap(c => c.combatants.contents);
  root.querySelectorAll("[data-combatant-id]").forEach(li => {
    if (li.querySelector(".o-tipo")) return;
    const c = todos.find(x => x.id === li.dataset.combatantId);
    const tipo = c?.actor?.type;
    if (!tipo) return;
    const etq = { pj: "PJ", npc: "NPC", monstruo: "Monstruo" }[tipo];
    if (!etq) return;
    const b = document.createElement("span");
    b.className = `o-tipo ${tipo}`;
    b.textContent = etq;
    (li.querySelector(".token-name, .combatant-name, h4") ?? li).append(b);
  });
}
