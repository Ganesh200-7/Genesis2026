import dotenv from "dotenv";
import os from "os";
import path from "path";
dotenv.config();

function resolveDatabaseUrl(): string {
  const configured = (process.env.DATABASE_URL || "").trim();
  if (process.env.VERCEL) {
    if (!configured || configured.startsWith("file:./") || configured.startsWith("file:../")) {
      const tmpPath = path.join(os.tmpdir(), "campus_intelligence.db").replace(/\\/g, "/");
      return `file:${tmpPath}`;
    }
    return configured;
  }
  return configured || "file:./dev.db";
}

const resolvedDatabaseUrl = resolveDatabaseUrl();
process.env.DATABASE_URL = resolvedDatabaseUrl;

export const env = {
  PORT: Number(process.env.PORT || 8000),
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:3000",
  DATABASE_URL: resolvedDatabaseUrl,
  JWT_SECRET: process.env.JWT_SECRET || "dev-secret-key-change-in-production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "12h",
  AI_PROVIDER: (process.env.AI_PROVIDER || "openai").toLowerCase(),
  AI_MODEL: process.env.AI_MODEL || "gpt-4o-mini",
  AI_API_KEY: (process.env.AI_API_KEY || "").trim(),
  AI_BASE_URL: (process.env.AI_BASE_URL || "").trim(),
  SEARCH_PROVIDER: (process.env.SEARCH_PROVIDER || "none").toLowerCase(),
  SEARCH_API_KEY: (process.env.SEARCH_API_KEY || "").trim(),
  COLLEGE_API_URL: (process.env.COLLEGE_API_URL || "https://indian-colleges-list.vercel.app").replace(/\/+$/, ""),
  get aiConfigured(): boolean {
    return Boolean(this.AI_API_KEY);
  },
};
