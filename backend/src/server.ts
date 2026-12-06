import fs from "fs";
import path from "path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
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

let dbInitPromise: Promise<void> | null = null;

function resolveInitSqlPath(): string | null {
  const candidates = [
    ...(typeof __dirname !== "undefined"
      ? [
          path.resolve(__dirname, "../../prisma/init.sql"),
          path.resolve(__dirname, "../../../prisma/init.sql"),
        ]
      : []),
    path.resolve(process.cwd(), "prisma/init.sql"),
    path.resolve(process.cwd(), "backend/prisma/init.sql"),
  ];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

async function ensureDatabaseReady(): Promise<void> {
  if (!env.DATABASE_URL.startsWith("file:")) {
    return;
  }
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      const dbFile = env.DATABASE_URL.replace(/^file:/, "");
      if (path.isAbsolute(dbFile)) {
        fs.mkdirSync(path.dirname(dbFile), { recursive: true });
        if (!fs.existsSync(dbFile)) {
          fs.writeFileSync(dbFile, "");
        }
      }

      const existingTables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='users';"
      );

      if (existingTables.length === 0) {
        const initSqlPath = resolveInitSqlPath();
        if (!initSqlPath) {
          throw new Error("Prisma SQLite init.sql not found for serverless database initialization.");
        }
        const sql = fs.readFileSync(initSqlPath, "utf-8").replace(/^\uFEFF/, "");
        const statements = sql
          .split(/;\s*(?:\r?\n|$)/)
          .map((s) => s.replace(/--.*$/gm, "").trim())
          .filter(Boolean);

        for (const stmt of statements) {
          await prisma.$executeRawUnsafe(stmt);
        }
      }

      const userCount = await prisma.user.count();
      if (userCount === 0) {
        await seedDatabase();
      }
    })().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  await dbInitPromise;
}

app.use("/api", async (req, res, next) => {
  if (req.path === "/health") {
    next();
    return;
  }
  try {
    await ensureDatabaseReady();
    next();
  } catch (err) {
    next(err);
  }
});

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

if (!process.env.VERCEL && typeof require !== "undefined" && require.main === module) {
  start().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

export default app;
