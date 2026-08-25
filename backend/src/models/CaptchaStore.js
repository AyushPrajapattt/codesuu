// In-memory CAPTCHA store (no Redis needed)
// Each token is valid for 5 minutes and single-use

const store = new Map(); // token → { answer, expiresAt, used }
const CAPTCHA_TTL_MS = 5 * 60 * 1000;

// Cleanup expired tokens every minute
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of store) {
    if (v.expiresAt < now) store.delete(k);
  }
}, 60_000);

export function storeCaptcha(token, answer) {
  store.set(token, { answer, expiresAt: Date.now() + CAPTCHA_TTL_MS, used: false });
}

export function verifyCaptcha(token, answer) {
  const entry = store.get(token);
  if (!entry) return { ok: false, reason: "Invalid or expired CAPTCHA. Please refresh." };
  if (entry.used) return { ok: false, reason: "CAPTCHA already used. Please refresh." };
  if (Date.now() > entry.expiresAt) {
    store.delete(token);
    return { ok: false, reason: "CAPTCHA expired. Please refresh." };
  }
  store.delete(token);
  if (String(entry.answer).toLowerCase() !== String(answer).toLowerCase()) {
    return { ok: false, reason: "Incorrect answer. Please try again." };
  }
  return { ok: true };
}
