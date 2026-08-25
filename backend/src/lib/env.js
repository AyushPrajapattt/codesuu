import dotenv from "dotenv";
dotenv.config();

export const ENV = {
  PORT:              process.env.PORT        || "3000",
  DB_URL:            process.env.DB_URL,
  NODE_ENV:          process.env.NODE_ENV    || "development",
  CLIENT_URL:        process.env.CLIENT_URL  || "http://localhost:5173",
  STREAM_API_KEY:    process.env.STREAM_API_KEY,
  STREAM_API_SECRET: process.env.STREAM_API_SECRET,
  CLERK_SECRET_KEY:  process.env.CLERK_SECRET_KEY,
  CLERK_PUBLISHABLE_KEY: process.env.CLERK_PUBLISHABLE_KEY,
  CLERK_WEBHOOK_SECRET: process.env.CLERK_WEBHOOK_SECRET,
  ONECOMPILER_API_KEY:   process.env.ONECOMPILER_API_KEY,
  ADMIN_CLERK_IDS:   process.env.ADMIN_CLERK_IDS || "",
  // Vercel sets this automatically to "1" in all serverless deployments
  VERCEL:            process.env.VERCEL,
};
