// ── In-memory rate limiter (no Redis required) ───────────────────────────────
// Sliding window per IP. Buckets auto-expire.

const windows = new Map(); // ip:endpoint → { count, resetAt }

function getKey(req, suffix = "") {
  const ip = req.ip || req.headers["x-forwarded-for"]?.split(",")[0] || "unknown";
  return `${ip}:${suffix}`;
}

function check(key, limit, windowMs) {
  const now = Date.now();
  let w = windows.get(key);
  if (!w || now > w.resetAt) {
    w = { count: 0, resetAt: now + windowMs };
    windows.set(key, w);
  }
  w.count++;
  return { allowed: w.count <= limit, remaining: Math.max(0, limit - w.count), resetAt: w.resetAt };
}

// Cleanup every 2 minutes
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of windows) if (v.resetAt < now) windows.delete(k);
}, 120_000);

// ── Middleware factories ──────────────────────────────────────────────────────
export function rateLimit({ limit = 60, windowMs = 60_000, endpoint = "api", message }) {
  return (req, res, next) => {
    const key = getKey(req, endpoint);
    const { allowed, remaining, resetAt } = check(key, limit, windowMs);

    res.setHeader("X-RateLimit-Limit", limit);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", Math.ceil(resetAt / 1000));

    if (!allowed) {
      return res.status(429).json({
        error: message || `Too many requests. Try again in ${Math.ceil((resetAt - Date.now()) / 1000)}s.`,
        code: "RATE_LIMITED",
      });
    }
    next();
  };
}

// Preset limiters
export const globalLimiter     = rateLimit({ limit: 200,  windowMs: 60_000,  endpoint: "global"  });
export const executeLimiter    = rateLimit({ limit: 15,   windowMs: 60_000,  endpoint: "execute", message: "Code execution limit reached (15/min). Slow down." });
export const sessionLimiter    = rateLimit({ limit: 10,   windowMs: 60_000,  endpoint: "session" });
export const captchaLimiter    = rateLimit({ limit: 10,   windowMs: 60_000,  endpoint: "captcha" });
export const otpLimiter        = rateLimit({ limit: 3,    windowMs: 300_000, endpoint: "otp",    message: "OTP requests limited to 3 per 5 minutes." });
export const adminLimiter      = rateLimit({ limit: 100,  windowMs: 60_000,  endpoint: "admin"   });
export const joinLimiter       = rateLimit({ limit: 20,   windowMs: 60_000,  endpoint: "join"    });
