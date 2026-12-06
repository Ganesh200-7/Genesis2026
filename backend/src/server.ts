import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import apiRouter from "./routes/api";
import { seedDatabase } from "../prisma/seed";

export const app = express();

function buildAllowedOrigins(): string[] {
  const origins = env.CORS_ORIGIN.split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (host) {
      origins.push(host.startsWith("http") ? host : `https://${host}`);
    }
  }

  return origins;
}

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const allowed = buildAllowedOrigins();
      if (allowed.includes("*") || allowed.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.use("/api", apiRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ detail: "Internal server error" });
});

async function start() {
  await seedDatabase();
  app.listen(env.PORT, () => {
    console.log(`Campus Intelligence Express API listening on http://localhost:${env.PORT}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

export default app;
