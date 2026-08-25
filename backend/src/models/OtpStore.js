// In-memory OTP store — 10-minute TTL, 3-attempt max
import crypto from "crypto";

const store = new Map(); // email → { otp, expiresAt, attempts }
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of store) {
    if (v.expiresAt < now) store.delete(k);
  }
}, 60_000);

export function generateOtp(email) {
  const otp = String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
  store.set(email.toLowerCase(), { otp, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 });
  return otp;
}

export function verifyOtp(email, guess) {
  const entry = store.get(email.toLowerCase());
  if (!entry) return { ok: false, reason: "No OTP found. Please request a new one." };
  if (Date.now() > entry.expiresAt) { store.delete(email); return { ok: false, reason: "OTP expired." }; }
  entry.attempts++;
  if (entry.attempts > MAX_ATTEMPTS) { store.delete(email); return { ok: false, reason: "Too many attempts. Please request a new OTP." }; }
  if (entry.otp !== String(guess)) return { ok: false, reason: `Incorrect OTP. ${MAX_ATTEMPTS - entry.attempts} attempts remaining.` };
  store.delete(email);
  return { ok: true };
}
