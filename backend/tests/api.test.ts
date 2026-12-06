import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/server";
import { seedDatabase } from "../prisma/seed";

let authToken = "";
let demoCollegeId = 0;
let createdCollegeId = 0;

describe("Campus Partnership Intelligence Agent - End-to-End API Tests", () => {
  beforeAll(async () => {
    await seedDatabase();
    const res = await request(app).post("/api/auth/login").send({
      email: "analyst@campusintelligence.in",
      password: "Analyst@123",
    });
    expect(res.status).toBe(200);
    authToken = res.body.access_token;
  });

  it("1. College search & discovery returns Kurnool & nearby colleges", async () => {
    const res = await request(app)
      .post("/api/discovery/search")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ state: "Andhra Pradesh", district: "Kurnool", city: "Kurnool", maxResults: 5 });

    expect(res.status).toBe(200);
    expect(res.body.colleges.length).toBeGreaterThanOrEqual(4);
    expect(res.body.agent_trace.length).toBeGreaterThanOrEqual(2);
  });

  it("2. College creation & duplicate prevention", async () => {
    const uniqueName = `Test Engineering College ${Date.now()}`;
    const createRes = await request(app)
      .post("/api/colleges")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        name: uniqueName,
        city: "Kurnool",
        district: "Kurnool",
        state: "Andhra Pradesh",
        verificationStatus: "Unverified",
      });

    expect(createRes.status).toBe(201);
    createdCollegeId = createRes.body.id;

    const dupRes = await request(app)
      .post("/api/colleges")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        name: uniqueName,
        city: "Kurnool",
        district: "Kurnool",
        state: "Andhra Pradesh",
      });

    expect(dupRes.status).toBe(409);
  });

  it("3. Placement percentage calculation & validation (placed <= eligible)", async () => {
    const badRes = await request(app)
      .post(`/api/colleges/${createdCollegeId}/placements`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        academicYear: "2024-25",
        departmentName: "Overall",
        eligibleStudents: 100,
        placedStudents: 150,
      });
    expect(badRes.status).toBe(400);

    const goodRes = await request(app)
      .post(`/api/colleges/${createdCollegeId}/placements`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        academicYear: "2024-25",
        departmentName: "Overall",
        eligibleStudents: 500,
        placedStudents: 300,
        isDemo: true,
      });
    expect(goodRes.status).toBe(201);
    expect(goodRes.body.placementPercentage).toBe(60);
  });

  it("4. Missing placement data handling & Opportunity scoring + weight validation", async () => {
    const collegesRes = await request(app)
      .get("/api/colleges")
      .set("Authorization", `Bearer ${authToken}`);
    expect(collegesRes.body.length).toBeGreaterThanOrEqual(5);
    const gprec = collegesRes.body.find((c: { name: string }) => c.name.includes("GPREC"));
    expect(gprec).toBeDefined();
    demoCollegeId = createdCollegeId;

    // Invalid weights (sum != 100)
    const badWeightRes = await request(app)
      .post(`/api/colleges/${demoCollegeId}/score`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ placement_gap: 50, skill_need: 30, student_strength: 20, data_freshness: 20 });
    expect(badWeightRes.status).toBe(400);

    // Score college with placement data
    const demoScoreRes = await request(app)
      .post(`/api/colleges/${demoCollegeId}/score`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ placement_gap: 40, skill_need: 30, student_strength: 20, data_freshness: 10 });
    expect(demoScoreRes.status).toBe(200);
    expect(demoScoreRes.body.overallScore).toBeGreaterThan(0);

    // Score GPREC (missing placement data -> normalized on available factors, provisional)
    const emptyCollegeRes = await request(app)
      .post("/api/colleges")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        name: `College Without Scoring Data ${Date.now()}`,
        city: "Kurnool",
        district: "Kurnool",
        state: "Andhra Pradesh",
      });
    expect(emptyCollegeRes.status).toBe(201);

    const gprecScoreRes = await request(app)
      .post(`/api/colleges/${emptyCollegeRes.body.id}/score`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({});
    expect(gprecScoreRes.status).toBe(200);
    expect(gprecScoreRes.body.isProvisional).toBe(true);
    expect(gprecScoreRes.body.completenessPct).toBeLessThan(100);
  });

  it("5. Training recommendations, Proposal generation & Human approval workflow", async () => {
    const recRes = await request(app)
      .post(`/api/colleges/${demoCollegeId}/recommendations`)
      .set("Authorization", `Bearer ${authToken}`);
    expect(recRes.status).toBe(200);
    expect(recRes.body.recommendations.length).toBeGreaterThan(0);

    const propRes = await request(app)
      .post(`/api/colleges/${demoCollegeId}/proposals`)
      .set("Authorization", `Bearer ${authToken}`);
    expect(propRes.status).toBe(201);
    const proposalId = propRes.body.id;

    const outreachRes = await request(app)
      .post("/api/outreach/generate")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ collegeId: demoCollegeId, proposalId, channel: "email" });
    expect(outreachRes.status).toBe(201);
    expect(outreachRes.body.approvalStatus).toBe("Pending Approval");
    expect(outreachRes.body.externalSendEnabled).toBe(false);

    const approveRes = await request(app)
      .post(`/api/outreach/${outreachRes.body.id}/approve`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ comments: "Looks good for T&P outreach" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.approvalStatus).toBe("Approved");
  });

  it("6. CRM updates, Follow-up creation & Activity logs", async () => {
    const crmRes = await request(app)
      .get("/api/crm")
      .set("Authorization", `Bearer ${authToken}`);
    expect(crmRes.status).toBe(200);
    const crmId = crmRes.body[0].id;

    const updateCrm = await request(app)
      .put(`/api/crm/${crmId}`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ stage: "Meeting Scheduled", newInteraction: "Scheduled T&P intro call" });
    expect(updateCrm.status).toBe(200);
    expect(updateCrm.body.stage).toBe("Meeting Scheduled");

    const fuRes = await request(app)
      .post("/api/followups")
      .set("Authorization", `Bearer ${authToken}`)
      .send({
        collegeId: demoCollegeId,
        title: "Follow up on proposal review",
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(fuRes.status).toBe(201);

    const actRes = await request(app)
      .get("/api/activity")
      .set("Authorization", `Bearer ${authToken}`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.length).toBeGreaterThan(0);
  });
});
