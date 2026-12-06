import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import apiRouter from "./routes/api";
import { seedDatabase } from "../prisma/seed";

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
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
