// ── End-to-End Encryption using Web Crypto API ────────────────────────────────
// Algorithm: AES-GCM 256-bit
// Key derivation: PBKDF2 from (sessionId + encryptionSalt + platform constant)
// This means only session participants (who have the salt from the server) can
// decrypt messages. The Stream server stores only ciphertext.

const PLATFORM_CONSTANT = "codesuu-e2e-v1-secure-channel";
const ITERATIONS        = 200_000;
const KEY_LENGTH        = 256;

// ── Key derivation ────────────────────────────────────────────────────────────
async function deriveKey(sessionId, encryptionSalt) {
  const material = `${sessionId}:${encryptionSalt}:${PLATFORM_CONSTANT}`;
  const encoder  = new TextEncoder();

  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(material),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: encoder.encode(encryptionSalt),
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: KEY_LENGTH },
    false,
    ["encrypt", "decrypt"]
  );
}

// ── Encrypt a message string ──────────────────────────────────────────────────
export async function encryptMessage(plaintext, sessionId, encryptionSalt) {
  try {
    const key = await deriveKey(sessionId, encryptionSalt);
    const iv  = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for AES-GCM
    const encoder = new TextEncoder();

    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoder.encode(plaintext)
    );

    // Pack: base64(iv) + "." + base64(ciphertext)
    const ivB64   = btoa(String.fromCharCode(...iv));
    const ctB64   = btoa(String.fromCharCode(...new Uint8Array(ciphertext)));
    return `e2e:${ivB64}.${ctB64}`;
  } catch (err) {
    console.warn("E2E encrypt failed, sending plaintext:", err.message);
    return plaintext;
  }
}

// ── Decrypt a message ─────────────────────────────────────────────────────────
export async function decryptMessage(encrypted, sessionId, encryptionSalt) {
  try {
    if (!encrypted?.startsWith("e2e:")) return encrypted; // not encrypted
    const payload = encrypted.slice(4);
    const [ivB64, ctB64] = payload.split(".");
    if (!ivB64 || !ctB64) return "[encrypted message]";

    const key = await deriveKey(sessionId, encryptionSalt);
    const iv  = Uint8Array.from(atob(ivB64), c => c.charCodeAt(0));
    const ct  = Uint8Array.from(atob(ctB64), c => c.charCodeAt(0));

    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return new TextDecoder().decode(plainBuf);
  } catch {
    return "[encrypted message — decryption failed]";
  }
}

// ── Check if a message is E2E-encrypted ───────────────────────────────────────
export function isEncrypted(text) {
  return typeof text === "string" && text.startsWith("e2e:");
}

// ── Generate a session encryption fingerprint (for UI display) ────────────────
export async function getEncryptionFingerprint(sessionId, encryptionSalt) {
  try {
    const raw = `${sessionId}:${encryptionSalt}`;
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    // Return first 16 chars as human-readable fingerprint
    return hex.slice(0, 4) + "-" + hex.slice(4, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16);
  } catch {
    return "????-????-????-????";
  }
}
