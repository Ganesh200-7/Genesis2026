import { Router } from "express";
import { requireAuth } from "../middleware/auth";
import * as authCtrl from "../controllers/authController";
import * as dashCtrl from "../controllers/dashboardController";
import * as collegeCtrl from "../controllers/collegeController";
import * as wfCtrl from "../controllers/workflowController";

const router = Router();

// Health check
router.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "campus-intelligence-express-api" });
});

// Authentication
router.post("/auth/register", authCtrl.register);
router.post("/auth/login", authCtrl.login);
router.get("/auth/me", requireAuth, authCtrl.getMe);

// Dashboard
router.get("/dashboard/stats", requireAuth, dashCtrl.getDashboardStats);
router.get("/dashboard/activity", requireAuth, dashCtrl.getDashboardActivity);

// Colleges & Discovery
router.get("/colleges", requireAuth, collegeCtrl.listColleges);
router.post("/colleges", requireAuth, collegeCtrl.createCollege);
router.get("/colleges/:id", requireAuth, collegeCtrl.getCollege);
router.put("/colleges/:id", requireAuth, collegeCtrl.updateCollege);
router.delete("/colleges/:id", requireAuth, collegeCtrl.deleteCollege);

router.post("/colleges/:id/contacts", requireAuth, collegeCtrl.upsertCollegeContact);
router.put("/colleges/:id/contacts/:contactId", requireAuth, collegeCtrl.upsertCollegeContact);
router.delete("/colleges/:id/contacts/:contactId", requireAuth, collegeCtrl.deleteCollegeContact);

router.get("/discovery/states", requireAuth, collegeCtrl.getDiscoveryStates);
router.get("/discovery/ap-colleges", requireAuth, collegeCtrl.getAPCollegesDirectory);
router.get("/discovery/colleges", requireAuth, collegeCtrl.getAPCollegesDirectory);
router.post("/discovery/search", requireAuth, collegeCtrl.discoverColleges);
router.post("/discovery/refresh", requireAuth, collegeCtrl.discoverColleges);
router.post("/colleges/:id/research", requireAuth, collegeCtrl.researchCollegeExternal);

// Placements & AI Analysis
router.get("/colleges/:id/placements", requireAuth, collegeCtrl.getPlacements);
router.post("/colleges/:id/placements", requireAuth, collegeCtrl.addPlacementMetric);
router.post("/colleges/:id/analyze", requireAuth, collegeCtrl.analyzePlacements);

// Opportunity Scoring
router.post("/colleges/:id/score", requireAuth, collegeCtrl.scoreOpportunity);
router.get("/opportunities", requireAuth, wfCtrl.listOpportunities);

// Training Recommendations
router.get("/training-programs", requireAuth, wfCtrl.listTrainingPrograms);
router.post("/colleges/:id/recommendations", requireAuth, collegeCtrl.generateRecommendations);
router.get("/colleges/:id/recommendations", requireAuth, collegeCtrl.getRecommendations);
router.put("/recommendations/:id", requireAuth, wfCtrl.updateRecommendation);

// Proposals
router.post("/colleges/:id/proposals", requireAuth, collegeCtrl.generateProposal);
router.get("/proposals", requireAuth, wfCtrl.listProposals);
router.put("/proposals/:id", requireAuth, wfCtrl.updateProposal);

// Outreach & Human Approval
router.post("/outreach/generate", requireAuth, wfCtrl.generateOutreach);
router.get("/outreach", requireAuth, wfCtrl.listOutreach);
router.put("/outreach/:id", requireAuth, wfCtrl.updateOutreach);
router.post("/outreach/:id/approve", requireAuth, wfCtrl.approveOutreach);
router.post("/outreach/:id/reject", requireAuth, wfCtrl.rejectOutreach);
router.post("/outreach/:id/send", requireAuth, wfCtrl.sendApprovedOutreach);

// CRM & Follow-ups
router.get("/crm", requireAuth, wfCtrl.listCRM);
router.post("/crm", requireAuth, wfCtrl.createCRM);
router.put("/crm/:id", requireAuth, wfCtrl.updateCRM);

router.get("/followups", requireAuth, wfCtrl.listFollowUps);
router.post("/followups", requireAuth, wfCtrl.createFollowUp);
router.put("/followups/:id", requireAuth, wfCtrl.updateFollowUp);

// Activity & Settings
router.get("/activity", requireAuth, wfCtrl.listActivity);
router.get("/settings/status", requireAuth, wfCtrl.getSettingsStatus);

// Central AI Agent Assistant & Pipeline
router.post("/agent/ask", requireAuth, wfCtrl.askAgentAssistant);
router.post("/agent/run-pipeline", requireAuth, wfCtrl.runAgentPipeline);

export default router;
