import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";

const OUTPUT_PATH = path.resolve(
  __dirname,
  "../../../Campus_Partnership_Intelligence_Agent_Documentation.pdf"
);

function generateDocPdf(): Promise<string> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 52, bottom: 52, left: 50, right: 50 },
      info: {
        Title: "Campus Partnership Intelligence Agent — Complete Project Documentation",
        Author: "Campus Intelligence",
        Subject: "Architecture, Features, Data Sources & APIs Guide",
      },
    });

    const stream = fs.createWriteStream(OUTPUT_PATH);
    doc.pipe(stream);

    const NAVY = "#0f172a";
    const BLUE = "#1f8cf9";
    const TEAL = "#0d9488";
    const SLATE = "#475569";
    const BORDER = "#cbd5e1";
    const LIGHT_BG = "#f8fafc";

    const addSectionTitle = (num: string, title: string) => {
      if (doc.y > 700) doc.addPage();
      doc.moveDown(0.7);
      doc
        .font("Helvetica-Bold")
        .fontSize(14)
        .fillColor(BLUE)
        .text(`${num}. ${title}`);
      doc
        .moveTo(50, doc.y + 2)
        .lineTo(545, doc.y + 2)
        .strokeColor(BORDER)
        .lineWidth(1)
        .stroke();
      doc.moveDown(0.5);
    };

    const addSubTitle = (title: string) => {
      if (doc.y > 730) doc.addPage();
      doc.moveDown(0.35);
      doc.font("Helvetica-Bold").fontSize(11).fillColor(NAVY).text(title);
      doc.moveDown(0.15);
    };

    const addBody = (text: string) => {
      doc.font("Helvetica").fontSize(9.5).fillColor(SLATE).text(text, { lineGap: 3 });
    };

    const addBullet = (label: string, detail: string) => {
      if (doc.y > 745) doc.addPage();
      doc
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .fillColor(NAVY)
        .text(`• ${label}: `, { continued: true })
        .font("Helvetica")
        .fillColor(SLATE)
        .text(detail, { lineGap: 2.5 });
    };

    // ==================== COVER HEADER ====================
    doc
      .roundedRect(50, 48, 495, 92, 10)
      .fill("#0a0f1c");
    doc
      .font("Helvetica-Bold")
      .fontSize(20)
      .fillColor("#ffffff")
      .text("Campus Partnership Intelligence Agent", 68, 66);
    doc
      .font("Helvetica")
      .fontSize(10.5)
      .fillColor("#93c5fd")
      .text("Discover Colleges. Understand Placement Needs. Build Partnerships.", 68, 94);
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#94a3b8")
      .text(
        "Complete Project Documentation — Features, Data Sources, External & Internal APIs, Database & Setup",
        68,
        114
      );

    doc.y = 158;

    // ==================== 1. PROJECT OVERVIEW ====================
    addSectionTitle("1", "What This Project Does (Simple Overview)");
    addBody(
      "Campus Partnership Intelligence Agent ('Campus Intelligence') is a full-stack AI-powered web platform built for training institutes and placement organizations. It helps partnership teams discover engineering colleges across India, inspect verified placement records without exposing student privacy, calculate transparent opportunity scores, generate evidence-backed training recommendations, draft custom partnership proposals, send human-approved outreach via Gmail or WhatsApp, and manage the entire college relationship pipeline."
    );
    doc.moveDown(0.3);
    addBody(
      "The initial 5-college focus covers Kurnool & Nandyal, Andhra Pradesh: GPCET, GPREC, Ashoka Women's Engineering College, Rajeev Gandhi Memorial College of Engineering & Technology (RGM), and Dr. K. V. Subba Reddy Institute of Technology (KVSRIT), while supporting all Indian states for college discovery."
    );

    // ==================== 2. TECHNOLOGY STACK ====================
    addSectionTitle("2", "Technology Stack (100% TypeScript & JavaScript)");
    addBullet("Frontend", "Next.js 15 (App Router), React 19, TypeScript (.tsx/.ts), Tailwind CSS v4, Lucide React icons, Recharts (analytics charts), and Leaflet (Satellite & Terrain campus map). Styled with a dark-first Syntax2Code-inspired UI (Space Grotesk + Inter fonts).");
    addBullet("Backend", "Node.js, Express.js, TypeScript, Zod (strict request & AI JSON output validation), JWT + bcryptjs authentication.");
    addBullet("Database & ORM", "Prisma ORM with 17 relational tables (SQLite file:./dev.db for zero-setup local dev; PostgreSQL 16 ready via Docker Compose & DATABASE_URL).");
    addBullet("Testing", "Vitest + Supertest end-to-end integration test suite (6/6 passing) + TypeScript strict type-checking.");

    // ==================== 3. EVERY FEATURE EXPLAINED ====================
    addSectionTitle("3", "Each Feature & Page — What It Does");

    addSubTitle("3.1 Authentication & Role-Based Access (/login)");
    addBody("Provides Sign In, Create Account, and JWT-protected routes. Supports Admin (can edit college contacts) and Analyst roles. Pre-configured demo credentials allow instant access.");

    addSubTitle("3.2 Main Dashboard (/dashboard)");
    addBody("Displays live database KPIs (Total Colleges, Verified Colleges, Avg Placed / College or Avg Placement Rate = Placed / Eligible x 100, High Opportunity Colleges, Proposals Generated, Pending Follow-ups) and 4 Recharts visualizations: College Distribution by Location, Placement Rate Comparison, Opportunity Score Comparison, and Engineering Branch Distribution.");

    addSubTitle("3.3 Central AI Agent Dashboard (/assistant)");
    addBody("An interactive AI command center. Users pick any college and either ask natural-language questions (placement summary, recruiters, opportunity score explanation, training needs, official contacts) or click 'Run Full Agent Pipeline' to execute Tavily Search & Extract -> Gemini Analysis -> Scoring -> Recommendations -> Proposal Draft -> Email Draft with full source citations.");

    addSubTitle("3.4 Interactive Campus Map (/map)");
    addBody("Displays all 5 partner engineering campuses on an interactive Leaflet map with a live switcher between Satellite (high-res hybrid imagery) and Terrain views, exact verified campus coordinates, custom pins, contact popups, 'Fit All 5', and one-click Google Maps directions.");

    addSubTitle("3.5 All-India College Discovery (/discovery)");
    addBody("Supports searching engineering colleges across all Indian states (defaulting to Andhra Pradesh -> Kurnool & nearby districts). Auto-loads engineering colleges into a searchable dropdown; selecting a college auto-populates read-only details (name, district, city, college type, branches) and prevents duplicate database entries.");

    addSubTitle("3.6 College Profiles & Contact Directory (/colleges & /colleges/[id])");
    addBody("Shows Basic Info, Student/Department branches, Placement Records, and Data Verification & Sources (with retrieval dates and source links). Includes a dedicated Contact Directory clearly distinguishing Placement Officer, Principal, and General Office contacts (editable by Admins only), plus a 'Research Placements (Tavily)' button.");

    addSubTitle("3.7 Placement Analytics (/analytics)");
    addBody("Displays branch-wise and multi-year placement charts, Verified Recruiters & Packages tables (hiding all student names and roll numbers), and an 'AI Analysis' button powered by Gemini + Tavily that flags missing, conflicting, or outdated data without ever inventing numbers.");

    addSubTitle("3.8 Explainable Opportunity Scoring (/scoring)");
    addBody("Calculates a deterministic 0-100 partnership score using configurable weights (must sum to 100%): Placement Gap (40%), Skill Need / Recruiter Headroom (30%), Student Strength / Branch Coverage (20%), and Data Freshness (10%). Shows factor-by-factor explanations, completeness percentage, and provisional status when primary fields are missing.");

    addSubTitle("3.9 AI Training Recommendations (/recommendations)");
    addBody("Reads a college's placement history, branches, packages, recruiters, and Tavily findings, then calls Gemini to recommend 2-4 relevant programs from the 11-course catalog (Python, Java, Full Stack, DSA, Data Science, AI/ML, Web Dev, SQL, Aptitude, Communication, Interview Prep) with target department, duration, delivery mode, expected outcomes, confidence level, and source URLs.");

    addSubTitle("3.10 Proposal Generator (/proposals)");
    addBody("Generates an editable 12-section college-specific partnership proposal (title, introduction, placement overview, training needs, objectives, schedule, commercial placeholders [TBD], next steps). Supports Preview, Edit, Save, Approve, Reject, Versioning, and Print / Export to PDF.");

    addSubTitle("3.11 Outreach Workspace — Human-in-the-Loop (/outreach)");
    addBody("Drafts personalized Email and WhatsApp outreach messages. Strict safety rule: AI NEVER sends messages automatically. Every draft starts as 'Pending Approval'. Users can edit, Approve, Reject, click 'Save & Print / PDF' (prints only the selected message), and—only after approval—click 'Send via Email' (opens Gmail Web Compose) or 'Send via WhatsApp' (opens wa.me with verified phone).");

    addSubTitle("3.12 Partnership CRM (/crm), Activity History (/activity) & Settings (/settings)");
    addBody("9-stage Kanban & Table CRM (New Prospect through Partnership Confirmed / Not Interested) with interaction notes and follow-up reminders. Activity History logs every important user/agent action chronologically. Settings displays live database, Gemini AI, and Tavily quota/cache diagnostics.");

    // ==================== 4. WHERE ALL DATA WAS TAKEN FROM ====================
    addSectionTitle("4", "Data Sources — Where Every College Fact Came From");
    addBody("Strict Integrity Rule: Zero placement numbers, contacts, or student counts were invented. Student names, roll numbers, and serial numbers from official lists are strictly excluded before storage.");
    doc.moveDown(0.25);
    addBullet("1. GPCET (Kurnool)", "Contact: placementofficer@gpcet.ac.in, +91 92814 74848, 08518-285088 (gpcet.ac.in/contact-us/). Placements: 2,989 aggregated selections (2019-20 to 2025-26) & 248 recruiters parsed from https://www.gpcet.ac.in/placement-record/ and uploaded PDF. Coords: 15.7971 N, 78.0774 E.");
    addBullet("2. GPREC (Kurnool)", "Contact: tpo@gprec.ac.in, +91 98496 62159, 08518-271054 (gprec.ac.in/training-placements/contact-us/). Placements: 2019-20 to 2024-25 branch-wise & overall summaries + 150 recruiters from gprec.ac.in/training-placements/placement-record/ PDFs & uploaded GPREC report. Coords: 15.7761 N, 78.0572 E.");
    addBullet("3. Ashoka Women's Engineering College (Kurnool)", "Contact: placements@ashokacollege.in, +91 80083 63232, +91 76800 76604 (ashokacollege.in/contact-us/). Placements: 2023-24, 2024-25 & 2025-26 aggregated branch counts & LPA packages from official PDFs at ashokacollege.in/placement-overview/. Coords: 15.740075 N, 78.0075469 E (Plus Code P2R4+2X5).");
    addBullet("4. RGM College (Nandyal)", "Contact: principal.9@jntua.ac.in / principal@rgmcet.edu.in, +91 85142 75203 (rgmcet.edu.in/contact). Placements: 12-year overall offers (2015-16 to 2026-27) & 42 recruiter counts from rgmcet.edu.in/Placement_Records. Coords: 15.5039 N, 78.3782 E.");
    addBullet("5. Dr. K. V. Subba Reddy Institute of Technology (Kurnool)", "Contacts: Placement Officer kvsr.placements@gmail.com (+91 76600 03345, drkvsrit.ac.in/contact/) & Principal principal.FH@jntua.ac.in (+91 98669 45287). Placements: Historical dept-wise & 2022-23 / 2025-26 records + 25 recruiters from drkvsrit.ac.in/placement-record/ & uploaded Excel/PDF. Coords: 15.7410298 N, 78.0071323 E.");
    addBullet("6. All-India Institution Directories", "Live Indian Colleges List API (indian-colleges-list.vercel.app) + uploaded 4,437-page 'College Institution AISHE Code.pdf' (2,614 AP colleges cached in JSON for instant search).");

    // ==================== 5. ALL APIS USED ====================
    addSectionTitle("5", "All External & Internal APIs Used");

    addSubTitle("5.1 External APIs (Server-Side Only — Keys Never Exposed to Frontend)");
    addBullet("Google Gemini API (gemini-3.8-flash)", "generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent — Performs AI placement analysis, Q&A, Tavily content extraction, training recommendations, proposal generation, and outreach drafting, all Zod-validated with graceful HTTP 429 fallback.");
    addBullet("Tavily Search & Extract API", "api.tavily.com/search and api.tavily.com/extract — Researches official .ac.in/.edu.in college websites, placement pages, and PDFs with 1-hour in-memory caching and quota tracking.");
    addBullet("Indian Colleges List API", "indian-colleges-list.vercel.app (/api/institutions/states, /states/{state}, /search, /states/{state}/{aicteid}) — Supplies all-India states and institution records.");
    addBullet("Google Satellite & Terrain Map Tiles + Nominatim", "mt1.google.com/vt/lyrs=y (Satellite Hybrid) & lyrs=p (Terrain) rendered via Leaflet; OpenStreetMap Nominatim used during setup to verify coordinates.");
    addBullet("Web Dispatch Actions (User-Triggered)", "Gmail Web Compose (mail.google.com/mail/?view=cm...) and WhatsApp Click-to-Chat (wa.me/<phone>?text=...).");

    addSubTitle("5.2 Internal Express.js REST APIs (Base: http://localhost:8000/api)");
    addBullet("Health & Auth", "GET /health | POST /auth/register | POST /auth/login | GET /auth/me");
    addBullet("Dashboard", "GET /dashboard/stats | GET /dashboard/activity");
    addBullet("Colleges & Contacts", "GET/POST /colleges | GET/PUT/DELETE /colleges/:id | POST/PUT/DELETE /colleges/:id/contacts (Admin only)");
    addBullet("Discovery & Research", "GET /discovery/states | GET /discovery/colleges | POST /discovery/search | POST /discovery/refresh | POST /colleges/:id/research");
    addBullet("Placements & Scoring", "GET/POST /colleges/:id/placements | POST /colleges/:id/analyze | POST /colleges/:id/score | GET /opportunities");
    addBullet("Recommendations & Proposals", "GET /training-programs | GET/POST /colleges/:id/recommendations | PUT /recommendations/:id | POST /colleges/:id/proposals | GET /proposals | PUT /proposals/:id");
    addBullet("Outreach & Approval", "POST /outreach/generate | GET /outreach | PUT /outreach/:id | POST /outreach/:id/approve | POST /outreach/:id/reject | POST /outreach/:id/send");
    addBullet("CRM, Follow-ups, Logs & AI Agent", "GET/POST /crm | PUT /crm/:id | GET/POST /followups | PUT /followups/:id | GET /activity | GET /settings/status | POST /agent/ask | POST /agent/run-pipeline");

    // ==================== 6. DATABASE & HOW TO RUN ====================
    addSectionTitle("6", "Database Schema (17 Tables) & Quick Start");
    addBody(
      "Prisma Models: User, College, CollegeDepartment, CollegeContact, PlacementMetric, Recruiter, DataSource, Opportunity, OpportunityFactor, TrainingProgram, TrainingRecommendation, Proposal, OutreachMessage, CRMRecord, FollowUpTask, ActivityLog, Approval."
    );
    doc.moveDown(0.3);
    addBullet("Start Backend (Port 8000)", "cd campus-intelligence/backend && npm run dev");
    addBullet("Start Frontend (Port 3000)", "cd campus-intelligence/frontend && npm run dev");
    addBullet("Run Integration Tests", "cd campus-intelligence/backend && npm test (6/6 Vitest + Supertest specs)");
    addBullet("Demo Accounts", "Analyst: analyst@campusintelligence.in / Analyst@123  |  Admin (can edit contacts): admin@campusintelligence.in / Admin@123");

    doc.end();
    stream.on("finish", () => resolve(OUTPUT_PATH));
    stream.on("error", reject);
  });
}

generateDocPdf()
  .then((out) => {
    console.log("Generated Project Documentation PDF at:", out);
    process.exit(0);
  })
  .catch((err) => {
    console.error("Failed to generate PDF:", err);
    process.exit(1);
  });
