const { DialogV2 } = foundry.applications.api;
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const Combat = foundry.documents.Combat;

const etiqueta = a => (a.type === "npc" ? " (NPC)" : a.type === "monstruo" ? " (Monstruo)" : ` (@${esc(game.users.find(u => a.testUserPermission(u, "OWNER") && !u.isGM)?.name ?? "PJ")})`);

function combateActivo() {
  return game.combats?.find(c => c.active) ?? game.combat ?? null;
}

async function elegir(titulo, actores) {
  if (!actores.length) { ui.notifications.warn("No hay personajes disponibles para añadir."); return []; }
  const content = `<div class="ocultos-dialogo">
    <p class="op-sub">Los NPC y monstruos tiran su iniciativa al instante. Los PJ verán un aviso para tirar la suya.</p>
    <div class="ck-col">${actores.map(a => `<label class="ck"><input type="checkbox" name="a_${a.id}"> ${esc(a.name)}${etiqueta(a)}</label>`).join("")}</div></div>`;
  const data = await DialogV2.prompt({
    window: { title: titulo }, content, rejectClose: false,
    ok: { label: "Confirmar", callback: (ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object }
  });
  if (!data) return [];
  return actores.filter(a => data[`a_${a.id}`] === true || data[`a_${a.id}`] === "on");
}

async function agregar(combat, actores) {
  const ya = new Set(combat.combatants.map(c => c.actorId));
  const nuevos = actores.filter(a => !ya.has(a.id));
  if (!nuevos.length) return ui.notifications.warn("Esos personajes ya estaban en el combate.");
  const datos = nuevos.map(a => {
    const token = canvas?.tokens?.placeables?.find(t => t.actor?.id === a.id);
    const d = { actorId: a.id };
    if (token) { d.tokenId = token.id; d.sceneId = canvas.scene.id; }
    return d;
  });
  const creados = await combat.createEmbeddedDocuments("Combatant", datos);
  // NPC y monstruos tiran solos; los PJ quedan pendientes (aviso en su pantalla).
  const auto = creados.filter(c => c.actor?.type !== "pj").map(c => c.id);
  if (auto.length) await combat.rollInitiative(auto);
}

export async function iniciarCombate() {
  if (!game.user.isGM) return;
  const elegidos = await elegir("Iniciar combate", game.actors.filter(a => ["pj", "npc", "monstruo"].includes(a.type)));
  if (!elegidos.length) return;
  for (const c of [...game.combats]) await c.delete();
  const datos = { active: true };
  if (canvas?.scene) datos.scene = canvas.scene.id;
  const combat = await Combat.create(datos);
  await agregar(combat, elegidos);
}

export async function agregarACombate() {
  if (!game.user.isGM) return;
  const combat = combateActivo();
  if (!combat) return ui.notifications.warn("No hay un combate activo. Usa «Iniciar combate».");
  const ya = new Set(combat.combatants.map(c => c.actorId));
  const elegidos = await elegir("Agregar a iniciativa", game.actors.filter(a => ["pj", "npc", "monstruo"].includes(a.type) && !ya.has(a.id)));
  if (elegidos.length) await agregar(combat, elegidos);
}

export async function terminarCombate() {
  if (!game.user.isGM) return;
  if (!game.combats?.size) return ui.notifications.warn("No hay combate activo.");
  const ok = await DialogV2.confirm({
    window: { title: "Terminar combate" },
    content: "<p>¿Terminar el combate actual? Se borrará el orden de iniciativa.</p>", rejectClose: false
  });
  if (ok) for (const c of [...game.combats]) await c.delete();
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
