// ── Password hashing using Node built-in crypto (no bcrypt needed) ───────────
import crypto from "crypto";

const ITERATIONS = 100_000;
const KEY_LEN    = 64;
const DIGEST     = "sha512";
const ENCODING   = "hex";

export async function hashPassword(plaintext) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(32).toString(ENCODING);
    crypto.pbkdf2(plaintext, salt, ITERATIONS, KEY_LEN, DIGEST, (err, key) => {
      if (err) return reject(err);
      resolve(`${salt}:${key.toString(ENCODING)}`);
    });
  });
}

export async function verifyPassword(plaintext, stored) {
  return new Promise((resolve, reject) => {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return resolve(false);
    crypto.pbkdf2(plaintext, salt, ITERATIONS, KEY_LEN, DIGEST, (err, key) => {
      if (err) return reject(err);
      const derived = key.toString(ENCODING);
      // Constant-time comparison
      try {
        resolve(crypto.timingSafeEqual(Buffer.from(derived), Buffer.from(hash)));
      } catch {
        resolve(false);
      }
    });
  });
}
