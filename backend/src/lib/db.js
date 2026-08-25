import mongoose from "mongoose";
import { ENV }  from "./env.js";

// ── Serverless-safe MongoDB connection with caching ───────────────────────────
// Vercel serverless: connections are cached on the module-level so they survive
// warm re-use across multiple requests on the same Lambda instance.
// Traditional server: connection is created once at startup.

let cachedConnection = null;
let connectionPromise = null; // Prevents multiple simultaneous connect() calls

export const connectDB = async () => {
  // Already connected
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  // A connect() is already in flight — await it instead of starting another
  if (connectionPromise) {
    return connectionPromise;
  }

  if (!ENV.DB_URL) {
    throw new Error("DB_URL is not defined in environment variables");
  }

  connectionPromise = mongoose
    .connect(ENV.DB_URL, {
      // These settings improve stability under serverless cold-start patterns
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    })
    .then((conn) => {
      cachedConnection = conn;
      connectionPromise = null;
      console.log("✅ Connected to MongoDB:", conn.connection.host);
      return conn;
    })
    .catch((error) => {
      connectionPromise = null;
      console.error("❌ MongoDB connection error:", error.message);
      // Do NOT call process.exit(1) in serverless — let the middleware
      // return a 503 instead of crashing the entire Lambda function.
      throw error;
    });

  return connectionPromise;
};
