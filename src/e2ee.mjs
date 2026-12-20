// End-to-end encrypted sync blob (feature 6), server side.
// The browser encrypts with a passphrase-derived key (PBKDF2 -> AES-GCM,
// see public/crypto-sync.js). The server only ever stores this ciphertext
// envelope; it never sees the passphrase or the plaintext. Validation here
// rejects anything that looks like plaintext so a buggy/malicious client
// cannot quietly downgrade the blob to cleartext.
export const E2EE_MAX_BYTES = 4 * 1024 * 1024;
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function validateE2eeBlob(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("encrypted blob object is required");
  }
  const allowed = new Set(["v", "kdf", "iterations", "salt", "iv", "ciphertext", "updatedAt"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new Error(`unexpected field "${key}" — server stores ciphertext only, no plaintext fields`);
    }
  }
  if (input.v !== 1) throw new Error("blob v must be 1");
  if (input.kdf !== "PBKDF2-SHA256") throw new Error("kdf must be PBKDF2-SHA256");
  const iterations = Number(input.iterations);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 2000000) {
    throw new Error("iterations must be between 100000 and 2000000");
  }
  for (const [field, min, max] of [["salt", 16, 64], ["iv", 16, 32]]) {
    const v = String(input[field] || "");
    if (!B64.test(v) || v.length < min || v.length > max) {
      throw new Error(`${field} must be base64 (${min}-${max} chars)`);
    }
  }
  const ct = String(input.ciphertext || "");
  if (!B64.test(ct) || ct.length < 24) throw new Error("ciphertext must be base64");
  if (ct.length > E2EE_MAX_BYTES) throw new Error("ciphertext over 4 MB limit");
  return { v: 1, kdf: "PBKDF2-SHA256", iterations,
    salt: String(input.salt), iv: String(input.iv), ciphertext: ct,
    updatedAt: new Date().toISOString() };
}
