import axios from "axios";

// VITE_API_URL examples:
//   Dev:        /api           (Vite proxy forwards to http://localhost:3000/api)
//   Production: https://your-backend.vercel.app/api
//
// If VITE_API_URL is not set we default to /api which works in dev.
// In production Vercel deployments set VITE_API_URL in the Vercel dashboard.
const rawConfiguredBaseURL = import.meta.env.VITE_API_URL?.trim();
const isDev = import.meta.env.DEV;

function normalizeConfiguredBaseURL(rawUrl) {
  if (!rawUrl) return null;
  if (rawUrl.startsWith("/")) return rawUrl;
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const protocol = /localhost|127\.0\.0\.1/i.test(rawUrl) ? "http://" : "https://";
  return `${protocol}${rawUrl}`;
}

const configuredBaseURL = normalizeConfiguredBaseURL(rawConfiguredBaseURL);
const isMisconfiguredProdApi = !configuredBaseURL && !isDev;
const baseURL = configuredBaseURL || (isDev ? "/api" : "/__missing_vite_api_url__");

if (rawConfiguredBaseURL && !rawConfiguredBaseURL.startsWith("/") && !/^https?:\/\//i.test(rawConfiguredBaseURL)) {
  console.warn(
    "VITE_API_URL is missing protocol; auto-normalized to:",
    configuredBaseURL
  );
}

if (isMisconfiguredProdApi) {
  console.error(
    "VITE_API_URL is missing in production. " +
    "Set VITE_API_URL to your backend URL (e.g. https://your-backend.vercel.app/api)."
  );
}

const axiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 30000, // 30s — matches Vercel's maxDuration
});

// Attach Clerk session token for cross-origin API auth (Vercel frontend + Render backend).
axiosInstance.interceptors.request.use(async (config) => {
  try {
    if (typeof window !== "undefined") {
      const token = await window?.Clerk?.session?.getToken?.();
      if (token) {
        config.headers = config.headers || {};
        if (!config.headers.Authorization && !config.headers.authorization) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
    }
  } catch (error) {
    console.debug("Unable to attach Clerk token:", error?.message || error);
  }
  return config;
});

// Global response error handler: surface network errors clearly
axiosInstance.interceptors.response.use(
  (res) => res,
  (error) => {
    if (!error.response) {
      console.error(
        "Network error — check that VITE_API_URL points to the backend:",
        baseURL
      );
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
