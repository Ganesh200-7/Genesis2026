# Campus Partnership Intelligence Agent

**Discover Colleges. Understand Placement Needs. Build Partnerships.**

An AI-powered full-stack TypeScript web application for training institutes and placement companies to discover engineering colleges (initially focused on **Kurnool, Andhra Pradesh** and nearby areas), analyze placement performance, compute transparent opportunity scores, generate evidence-backed training recommendations, draft partnership proposals, and manage college relationships with human-in-the-loop approval.

## Technology Stack (100% JavaScript / TypeScript)

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript (`.tsx`/`.ts`), Tailwind CSS v4, Lucide React, Recharts
- **Backend:** Node.js, Express.js, TypeScript (`.ts`), Zod validation, JWT + bcryptjs authentication
- **Database:** Prisma ORM (SQLite `file:./dev.db` for zero-setup local dev; PostgreSQL ready via `DATABASE_URL`)
- **AI Integration:** Configurable OpenAI / Gemini JSON mode via Express backend with Zod validation and deterministic fallback mode when `AI_API_KEY` is not set.

## Project Structure

```
campus-intelligence/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── agents/campusAgents.ts
│   │   ├── config/{env.ts,prisma.ts}
│   │   ├── controllers/{authController.ts,collegeController.ts,dashboardController.ts,workflowController.ts}
│   │   ├── middleware/auth.ts
│   │   ├── routes/api.ts
│   │   ├── services/{discoveryService.ts,llmService.ts,scoringService.ts}
│   │   ├── utils/activity.ts
│   │   └── server.ts
│   ├── tests/api.test.ts
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (pages): login, dashboard, discovery, colleges, colleges/[id], analytics, scoring, recommendations, proposals, outreach, crm, activity, settings
│   │   │   ├── globals.css
│   │   │   └── layout.tsx
│   │   ├── components/{AppShell.tsx,ui/primitives.tsx}
│   │   ├── services/api.ts
│   │   └── types/index.ts
│   ├── next.config.ts
│   ├── package.json
│   └── tsconfig.json
├── .env.example
├── docker-compose.yml
└── README.md
```

## Quick Start

### 1. Backend (Express + Prisma)
```bash
cd campus-intelligence/backend
npm install
npx prisma generate
npx prisma db push
npm run seed
npm run dev
```
Backend runs on `http://localhost:8000` (API base: `http://localhost:8000/api`).

### 2. Frontend (Next.js)
```bash
cd campus-intelligence/frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:3000`.

### 3. Demo Login Credentials
- **Analyst:** `analyst@campusintelligence.in` / `Analyst@123`
- **Admin:** `admin@campusintelligence.in` / `Admin@123`

### 4. Running Tests
```bash
cd campus-intelligence/backend
npm test
```

## Environment Variables
See `.env.example`.
- `AI_API_KEY`: Optional. If omitted, the platform runs in deterministic Fallback / Demo Mode without failing.
- `SEARCH_API_KEY`: Optional (`serper`). If omitted, Discovery uses the verified Kurnool & nearby engineering college registry and supports manual college entry.
- `DATABASE_URL`: Defaults to `file:./dev.db` for local dev; switch to `postgresql://...` for PostgreSQL.

Local `.env` files, databases, and PDF documents are excluded from Git. Provide any PDF inputs locally when using PDF import features.
