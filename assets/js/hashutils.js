/**
 * hashutils.js — interfaz async unificada sobre las 5 familias de hash.
 * Motor: hash-wasm (MIT, WebAssembly) para SHA-1/SHA-2/SHA-3/BLAKE2/BLAKE3,
 * más js-sha3 (MIT) solo para las variantes SHAKE128/256 (salida extensible).
 *
 * Todas las funciones devuelven Promise<string> con el hash en hexadecimal.
 */
globalThis.HashUtils = (function () {
  "use strict";

  const enc = new TextEncoder();

  async function sha1(text) { return hashwasm.sha1(enc.encode(text)); }
  async function sha224(text) { return hashwasm.sha224(enc.encode(text)); }
  async function sha256(text) { return hashwasm.sha256(enc.encode(text)); }
  async function sha384(text) { return hashwasm.sha384(enc.encode(text)); }
  async function sha512(text) { return hashwasm.sha512(enc.encode(text)); }
  /* SHA-512/224 y SHA-512/256 usan un IV inicial distinto (no son un simple
     truncado de SHA-512): esta demo no los reproduce en vivo; se explican
     en el texto y se pueden ejecutar de verdad con hashlib en el bloque Python. */

  async function sha3(text, bits) { return hashwasm.sha3(enc.encode(text), bits || 256); }
  async function sha3_224(text) { return sha3(text, 224); }
  async function sha3_256(text) { return sha3(text, 256); }
  async function sha3_384(text) { return sha3(text, 384); }
  async function sha3_512(text) { return sha3(text, 512); }
  async function keccak256(text) { return hashwasm.keccak(enc.encode(text), 256); }

  function shake128(text, outputBits) {
    return Promise.resolve(globalThis.shake128(text, outputBits || 256));
  }
  function shake256(text, outputBits) {
    return Promise.resolve(globalThis.shake256(text, outputBits || 512));
  }

  async function blake2b(text, bits, key) {
    return hashwasm.blake2b(enc.encode(text), bits || 512, key ? enc.encode(key) : undefined);
  }
  async function blake2s(text, bits, key) {
    return hashwasm.blake2s(enc.encode(text), bits || 256, key ? enc.encode(key) : undefined);
  }

  async function blake3(text, bits, key) {
    return hashwasm.blake3(enc.encode(text), bits || 256, key ? enc.encode(key) : undefined);
  }

  /* --- catálogo usado por los widgets multi-algoritmo (avalancha, comparativas) --- */
  const ALGORITHMS = [
    { id: "sha1", label: "SHA-1", bits: 160, fn: (t) => sha1(t), colorVar: "--sha1" },
    { id: "sha2", label: "SHA-256", bits: 256, fn: (t) => sha256(t), colorVar: "--sha2" },
    { id: "sha3", label: "SHA3-256", bits: 256, fn: (t) => sha3_256(t), colorVar: "--sha3" },
    { id: "blake2", label: "BLAKE2b-256", bits: 256, fn: (t) => blake2b(t, 256), colorVar: "--blake2" },
    { id: "blake3", label: "BLAKE3", bits: 256, fn: (t) => blake3(t, 256), colorVar: "--blake3" },
  ];

  /* localizador por id, usado por los widgets y el worker de fuerza bruta */
  const BY_ID = {
    sha1: (t) => sha1(t),
    sha256: (t) => sha256(t),
    sha3_256: (t) => sha3_256(t),
    blake2b: (t) => blake2b(t, 256),
    blake3: (t) => blake3(t, 256),
  };
  async function computeById(algoId, text) {
    const fn = BY_ID[algoId];
    if (!fn) throw new Error("algoritmo desconocido: " + algoId);
    return fn(text);
  }

  /** primeros `bits` bits del hash, como cadena hex (para demos de fuerza bruta/cumpleaños) */
  function truncateHex(hex, bits) {
    const nibbles = Math.ceil(bits / 4);
    let out = hex.slice(0, nibbles);
    const rem = bits % 4;
    if (rem !== 0) {
      const lastVal = parseInt(out[out.length - 1], 16);
      const mask = 0xf << (4 - rem) & 0xf;
      out = out.slice(0, -1) + (lastVal & mask).toString(16);
    }
    return out;
  }
  async function computeTruncated(algoId, text, bits) {
    const full = await computeById(algoId, text);
    return truncateHex(full, bits);
  }

  function hexToBinary(hex) {
    let bin = "";
    for (let i = 0; i < hex.length; i++) {
      bin += parseInt(hex[i], 16).toString(2).padStart(4, "0");
    }
    return bin;
  }

  function bitDiff(hexA, hexB) {
    const a = hexToBinary(hexA), b = hexToBinary(hexB);
    let diff = 0;
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) if (a[i] !== b[i]) diff++;
    return { diff, total: len, bits: a, bitsOther: b };
  }

  /* --- auto-verificación contra vectores de prueba conocidos --- */
  const TEST_VECTORS = {
    "sha1('')": ["da39a3ee5e6b4b0d3255bfef95601890afd80709", () => sha1("")],
    "sha256('')": ["e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", () => sha256("")],
    "sha3_256('')": ["a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a", () => sha3_256("")],
    "blake2b('')": ["786a02f742015903c6c6fd852552d272912f4740e15847618a86e217f71f5419d25e1031afee585313896444934eb04b903a685b1448b755d56f701afe9be2ce", () => blake2b("")],
    "blake3('')": ["af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262", () => blake3("")],
  };

  async function selfTest() {
    const results = [];
    for (const [name, [expected, fn]] of Object.entries(TEST_VECTORS)) {
      const got = await fn();
      results.push({ name, expected, got, pass: got === expected });
    }
    return results;
  }

  return {
    sha1, sha224, sha256, sha384, sha512,
    sha3, sha3_224, sha3_256, sha3_384, sha3_512, keccak256,
    shake128, shake256,
    blake2b, blake2s, blake3,
    ALGORITHMS, hexToBinary, bitDiff, selfTest,
    computeById, truncateHex, computeTruncated,
  };
})();
