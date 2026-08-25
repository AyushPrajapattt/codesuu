// ── Geo-restriction middleware ────────────────────────────────────────────────
// Uses ip-api.com free tier (no key needed, 45 req/min).
// Falls back gracefully if geo lookup fails.
import ActivityLog from "../models/ActivityLog.js";

const geoCache = new Map(); // ip → { country, city, expiresAt }
const GEO_CACHE_TTL = 24 * 60 * 60 * 1000; // 24h

// Countries blocked globally on codesuu platform (OFAC + high-abuse list)
// Operators can extend this in ENV var BLOCKED_COUNTRIES (comma-separated ISO codes)
const DEFAULT_BLOCKED = new Set([
  "KP", // North Korea
  "IR", // Iran (OFAC)
  "SY", // Syria (OFAC)
  "CU", // Cuba (OFAC)
  "RU", // Russia (optional — remove if needed)
]);

function getBlockedSet() {
  const envList = (process.env.BLOCKED_COUNTRIES || "").split(",").map(s => s.trim().toUpperCase()).filter(Boolean);
  return new Set([...DEFAULT_BLOCKED, ...envList]);
}

export async function lookupGeo(ip) {
  if (!ip || ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return { country: "LOCAL", city: "Local" };
  }
  const cached = geoCache.get(ip);
  if (cached && Date.now() < cached.expiresAt) return cached;

  try {
    const r = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,countryCode,city`, {
      signal: AbortSignal.timeout(2000), // Reduced from 3s to avoid Vercel timeouts
    });
    if (!r.ok) return { country: "UNKNOWN", city: "" };
    const d = await r.json();
    if (d.status !== "success") return { country: "UNKNOWN", city: "" };
    const result = { country: d.countryCode, city: d.city || "", expiresAt: Date.now() + GEO_CACHE_TTL };
    geoCache.set(ip, result);
    return result;
  } catch {
    return { country: "UNKNOWN", city: "" };
  }
}

export function geoRestriction(req, res, next) {
  const ip = req.ip || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
  const blocked = getBlockedSet();

  lookupGeo(ip).then(({ country, city }) => {
    req.geo = { country, city, ip };

    if (blocked.has(country)) {
      // Log the block
      ActivityLog.create({
        ip, action: "geo_blocked", severity: "warn",
        country, city,
        metadata: { blockedCountry: country },
      }).catch(() => {});

      return res.status(403).json({
        error: "Access denied from your region.",
        code: "GEO_BLOCKED",
      });
    }
    next();
  }).catch(() => next()); // fail-open
}

// Lightweight version for specific session-level restriction
export async function checkSessionGeo(session, ip) {
  if (!session?.geoRestriction?.enabled) return { allowed: true };
  const allowed = session.geoRestriction.allowedCountries;
  if (!allowed || allowed.length === 0) return { allowed: true };
  const { country } = await lookupGeo(ip);
  if (allowed.includes(country) || country === "LOCAL") return { allowed: true };
  return { allowed: false, country };
}
