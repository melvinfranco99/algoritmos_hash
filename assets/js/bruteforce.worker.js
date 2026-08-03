/**
 * bruteforce.worker.js — ejecuta búsquedas de fuerza bruta (minado/preimagen)
 * y simulaciones de la paradoja del cumpleaños (colisiones) SIN bloquear la
 * pestaña principal. Reutiliza hashutils.js para no duplicar la lógica de hash.
 */
importScripts("vendor/hash-wasm.min.js", "vendor/sha3.min.js", "hashutils.js");

let stopped = false;
const CHUNK = 400; // hashes por lote antes de ceder el control y reportar avance

function randomHex(len) {
  let s = "";
  for (let i = 0; i < len; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
}

async function sleep0() {
  return new Promise((r) => setTimeout(r, 0));
}

/* --- minado: busca un nonce tal que hash(prefix+nonce) tenga N ceros hex de prefijo --- */
async function mine({ algo, prefix, zeros }) {
  const target = "0".repeat(zeros);
  let nonce = 0;
  let attempts = 0;
  const t0 = performance.now();
  let lastReport = t0;
  while (!stopped) {
    for (let i = 0; i < CHUNK; i++) {
      const candidate = prefix + nonce;
      const hex = await HashUtils.computeById(algo, candidate);
      attempts++;
      if (hex.startsWith(target)) {
        postMessage({ type: "found", attempts, elapsedMs: performance.now() - t0, nonce, hash: hex, candidate });
        return;
      }
      nonce++;
    }
    const now = performance.now();
    if (now - lastReport > 120) {
      postMessage({ type: "progress", attempts, elapsedMs: now - t0, rate: attempts / ((now - t0) / 1000) });
      lastReport = now;
      await sleep0();
    }
  }
  postMessage({ type: "stopped", attempts });
}

/* --- preimagen por fuerza bruta: busca un texto cuyo hash truncado == target --- */
async function preimage({ algo, bits, target }) {
  let attempts = 0;
  const t0 = performance.now();
  let lastReport = t0;
  while (!stopped) {
    for (let i = 0; i < CHUNK; i++) {
      const candidate = randomHex(16);
      const hex = await HashUtils.computeTruncated(algo, candidate, bits);
      attempts++;
      if (hex === target) {
        postMessage({ type: "found", attempts, elapsedMs: performance.now() - t0, candidate, hash: hex });
        return;
      }
    }
    const now = performance.now();
    if (now - lastReport > 120) {
      postMessage({ type: "progress", attempts, elapsedMs: now - t0, rate: attempts / ((now - t0) / 1000) });
      lastReport = now;
      await sleep0();
    }
  }
  postMessage({ type: "stopped", attempts });
}

/* --- paradoja del cumpleaños: hashea entradas al azar hasta que dos truncados coincidan --- */
async function birthday({ algo, bits }) {
  const seen = new Map();
  let attempts = 0;
  const t0 = performance.now();
  let lastReport = t0;
  while (!stopped) {
    for (let i = 0; i < CHUNK; i++) {
      const candidate = randomHex(20);
      const hex = await HashUtils.computeTruncated(algo, candidate, bits);
      attempts++;
      if (seen.has(hex)) {
        postMessage({
          type: "found",
          attempts,
          elapsedMs: performance.now() - t0,
          a: seen.get(hex),
          b: candidate,
          hash: hex,
        });
        return;
      }
      seen.set(hex, candidate);
    }
    const now = performance.now();
    if (now - lastReport > 120) {
      postMessage({ type: "progress", attempts, elapsedMs: now - t0, rate: attempts / ((now - t0) / 1000) });
      lastReport = now;
      await sleep0();
    }
  }
  postMessage({ type: "stopped", attempts });
}

onmessage = function (e) {
  const msg = e.data;
  if (msg.type === "stop") {
    stopped = true;
    return;
  }
  stopped = false;
  if (msg.type === "mine") mine(msg);
  else if (msg.type === "preimage") preimage(msg);
  else if (msg.type === "birthday") birthday(msg);
};
