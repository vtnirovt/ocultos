import { CentralRoll, clasificar } from "./rolls.mjs";

/** Efectos de pantalla según el resultado: Caos, Pifia, Éxito y Milagro. */
const EFECTOS = {
  triple1: { clase: "fx-caos", texto: "CAOS", ms: 4800 },
  doble1: { clase: "fx-pifia", texto: "PIFIA", ms: 3000 },
  doble10: { clase: "fx-exito", texto: "ÉXITO", ms: 3200 },
  triple10: { clase: "fx-milagro", texto: "MILAGRO", ms: 5400 }
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pendientes = new Map();

function particulas(cont, n, clase, cfg) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i");
    p.className = clase;
    cfg(p, i);
    cont.append(p);
  }
}

function jugar(cls) {
  const e = EFECTOS[cls];
  if (!e || !game.settings.get("ocultos", "efectos")) return;
  const fx = document.createElement("div");
  fx.className = `ocultos-fx ${e.clase}`;
  fx.style.setProperty("--ms", `${e.ms}ms`);
  if (cls === "triple1") {
    particulas(fx, 28, "llama", p => {
      p.style.setProperty("--x", `${rnd(-2, 98)}%`);
      p.style.setProperty("--w", `${rnd(60, 160)}px`);
      p.style.setProperty("--d", `${rnd(0, 1.6).toFixed(2)}s`);
    });
    particulas(fx, 20, "sangre", p => {
      p.style.setProperty("--x", `${rnd(0, 99)}%`);
      p.style.setProperty("--w", `${rnd(5, 14).toFixed(0)}px`);
      p.style.setProperty("--h", `${rnd(60, 220).toFixed(0)}px`);
      p.style.setProperty("--d", `${rnd(0, 1.8).toFixed(2)}s`);
    });
  } else if (cls === "triple10") {
    fx.insertAdjacentHTML("beforeend", `<div class="haz"></div>`);
    particulas(fx, 46, "chispa", p => {
      p.style.setProperty("--x", `${rnd(22, 78)}%`);
      p.style.setProperty("--w", `${rnd(4, 13).toFixed(0)}px`);
      p.style.setProperty("--d", `${rnd(0, 2.2).toFixed(2)}s`);
      p.style.setProperty("--dx", `${rnd(-120, 120).toFixed(0)}px`);
    });
  }
  fx.insertAdjacentHTML("beforeend", `<div class="fx-texto">${e.texto}</div>`);
  document.body.append(fx);
  setTimeout(() => fx.remove(), e.ms + 200);
}

function claseDe(msg) {
  const f = msg.flags?.ocultos?.cls;
  if (f) return f;
  try {
    const r = msg.rolls?.[0];
    if (r instanceof CentralRoll) return clasificar(CentralRoll.valores(r), r.total, null)?.cls ?? null;
  } catch (err) { /* sin efecto */ }
  return null;
}

export function iniciarEfectos() {
  Hooks.on("createChatMessage", msg => {
    const cls = claseDe(msg);
    if (!cls || !EFECTOS[cls] || msg.visible === false) return;
    const dsn = game.modules.get("dice-so-nice")?.active && game.dice3d;
    if (!dsn) return jugar(cls);
    // Con Dice So Nice, el efecto espera a que terminen de caer los dados.
    pendientes.set(msg.id, cls);
    setTimeout(() => { if (pendientes.delete(msg.id)) jugar(cls); }, 9000);
  });
  Hooks.on("diceSoNiceRollComplete", messageId => {
    const cls = pendientes.get(messageId);
    if (cls && pendientes.delete(messageId)) jugar(cls);
  });
}
