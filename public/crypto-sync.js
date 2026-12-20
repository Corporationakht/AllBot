/* AllBot E2EE sync crypto (feature 6) — runs ONLY in the browser.
   Passphrase -> PBKDF2-SHA256 (310k iterations, random salt) -> AES-GCM-256.
   The passphrase and derived key never leave this device; the server stores
   only the ciphertext envelope. Loaded lazily with extras.js.
   Also loadable in Node tests via vm (attaches to globalThis). */
(function () {
  "use strict";
  const subtle = () => {
    const c = globalThis.crypto;
    if (!c?.subtle) throw new Error(
      "WebCrypto is unavailable here. E2EE sync needs a secure context (https or localhost).");
    return c.subtle;
  };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => { // chunked: spread would overflow on large backups
    const bytes = new Uint8Array(buf); let bin = "";
    for (let i = 0; i < bytes.length; i += 32768) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    }
    return btoa(bin);
  };
  const unb64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  const ITERATIONS = 310000;

  async function deriveKey(passphrase, salt, iterations) {
    const base = await subtle().importKey("raw", enc.encode(String(passphrase)),
      "PBKDF2", false, ["deriveKey"]);
    return subtle().deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  async function encryptJson(passphrase, value) {
    if (!passphrase || String(passphrase).length < 8) {
      throw new Error("Passphrase must be at least 8 characters.");
    }
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt, ITERATIONS);
    const ct = await subtle().encrypt({ name: "AES-GCM", iv }, key,
      enc.encode(JSON.stringify(value)));
    return { v: 1, kdf: "PBKDF2-SHA256", iterations: ITERATIONS,
      salt: b64(salt), iv: b64(iv), ciphertext: b64(ct) };
  }

  async function decryptJson(passphrase, blob) {
    if (!blob || blob.v !== 1) throw new Error("No encrypted sync blob found on the server.");
    const key = await deriveKey(passphrase, unb64(blob.salt), blob.iterations);
    let plain;
    try {
      plain = await subtle().decrypt({ name: "AES-GCM", iv: unb64(blob.iv) },
        key, unb64(blob.ciphertext));
    } catch {
      // AES-GCM auth failure: wrong passphrase or tampered ciphertext.
      throw new Error("Could not decrypt — wrong passphrase, or the stored blob was tampered with.");
    }
    return JSON.parse(dec.decode(plain));
  }

  globalThis.AllBotCrypto = { encryptJson, decryptJson, ITERATIONS };
})();
