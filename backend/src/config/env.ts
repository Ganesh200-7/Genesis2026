import dotenv from "dotenv";
dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 8000),
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:3000",
  DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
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
