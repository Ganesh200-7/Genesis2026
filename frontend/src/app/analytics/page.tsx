"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card, verificationBadgeVariant } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College } from "@/types";
import { Sparkles, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface AnalysisResult {
  collegeId: number;
  collegeName: string;
  mode: string;
  performanceSummary: string;
  identifiedDataGaps: string[];
  possibleSkillGaps: string[];
  improvementAreas: string[];
  recommendedNextAction: string;
  observedEvidence: string[];
}

export default function AnalyticsPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    apiFetch<College[]>("/colleges").then((list) => {
      setColleges(list);
      const withMetrics = list.find((c) => c.placementMetrics && c.placementMetrics.length > 0) || list[0];
      if (withMetrics) setSelectedId(withMetrics.id);
    });
  }, []);

  const college = colleges.find((c) => c.id === selectedId);
  const overallMetrics =
    college?.placementMetrics
      .filter((m) => m.departmentName.toLowerCase() === "overall")
      .sort((a, b) => b.academicYear.localeCompare(a.academicYear)) ?? [];
  const latestOverall = overallMetrics[0];
  const latestYear = latestOverall?.academicYear;
  const branchMetricsAll =
    college?.placementMetrics.filter((m) => m.departmentName.toLowerCase() !== "overall") ?? [];
  const branchMetrics = latestYear
    ? branchMetricsAll.filter((m) => m.academicYear === latestYear)
    : branchMetricsAll;

  const handleAnalyze = async () => {
    if (!selectedId) return;
    setLoadingAi(true);
    try {
      const res = await apiFetch<AnalysisResult>(`/colleges/${selectedId}/analyze`, {
        method: "POST",
      });
      setAnalysis(res);
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <AppShell title="Placement Analytics">
      <div className="space-y-6">
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Select College for Placement Analysis
            </label>
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(Number(e.target.value));
                setAnalysis(null);
              }}
              className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <Button variant="teal" onClick={handleAnalyze} disabled={loadingAi || !selectedId}>
            <Sparkles className="h-4 w-4" />
            {loadingAi ? "Analyzing..." : "AI Analysis"}
          </Button>
        </Card>

        {college && (
          <>
            {college.isDemo && (
              <div className="rounded-lg bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                <strong>DEMO DATA:</strong> These placement figures are sample test data (500 eligible, 300 placed = 60%) for demonstrating analytics.
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <h3 className="text-sm font-semibold text-slate-900 mb-1">
                  Branch-wise Placed Students
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  {latestYear ? `Academic year ${latestYear}` : "Latest available academic year"}
                </p>
                {branchMetrics.length === 0 ? (
                  <p className="text-sm text-slate-500 py-12 text-center">
                    Branch-wise placed student data is not available.
                  </p>
                ) : (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={branchMetrics}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="departmentName" tick={{ fontSize: 11 }} />
                        <YAxis />
                        <Tooltip />
                        <Bar
                          dataKey="placedStudents"
                          name="Placed Students"
                          fill="#2563eb"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card>
                <h3 className="text-sm font-semibold text-slate-900 mb-4">
                  Academic-Year Placed Students Trend
                </h3>
                {overallMetrics.length === 0 ? (
                  <p className="text-sm text-slate-500 py-12 text-center">
                    Academic-year placed student data is not available.
                  </p>
                ) : (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={[...overallMetrics].reverse()}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="academicYear" tick={{ fontSize: 11 }} />
                        <YAxis />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="placedStudents"
                          name="Placed Students"
                          stroke="#0d9488"
                          strokeWidth={3}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card className="p-0 overflow-hidden lg:col-span-2">
                <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Verified Recruiters &amp; Packages ({college.recruiters?.length ?? 0} entries)
                  </h3>
                  <span className="text-xs text-slate-500">
                    Student names &amp; roll numbers hidden per privacy policy
                  </span>
                </div>
                {college.recruiters && college.recruiters.length > 0 ? (
                  <div className="overflow-x-auto max-h-72">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase sticky top-0">
                        <tr>
                          <th className="px-4 py-2">Company</th>
                          <th className="px-4 py-2">Academic Year</th>
                          <th className="px-4 py-2">Offers / Scope</th>
                          <th className="px-4 py-2">Package (LPA)</th>
                          <th className="px-4 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {college.recruiters.slice(0, 50).map((r) => (
                          <tr key={r.id}>
                            <td className="px-4 py-2 font-medium text-slate-900">{r.companyName}</td>
                            <td className="px-4 py-2">{r.academicYear || "Not Available"}</td>
                            <td className="px-4 py-2">{r.rolesOffered || "Not Available"}</td>
                            <td className="px-4 py-2">{r.packageLpa !== null ? `${r.packageLpa} LPA` : "Not Available"}</td>
                            <td className="px-4 py-2">
                              <Badge variant={verificationBadgeVariant(r.verificationStatus)}>{r.verificationStatus}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 py-12 text-center">
                    Verified recruiter and package data is not available.
                  </p>
                )}
              </Card>
            </div>

            {analysis && (
              <Card className="border-teal-200 bg-teal-50/30 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">AI Placement Analysis</h3>
                  <Badge variant="teal">{analysis.mode}</Badge>
                </div>
                <p className="text-sm text-slate-800">{analysis.performanceSummary}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="font-semibold text-slate-900 mb-1">Observed Evidence</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {analysis.observedEvidence.map((e, i) => <li key={i}>{e}</li>)}
                    </ul>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="font-semibold text-slate-900 mb-1">Identified Data Gaps</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {analysis.identifiedDataGaps.map((g, i) => <li key={i}>{g}</li>)}
                    </ul>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="font-semibold text-slate-900 mb-1">Possible Skill Gaps (Evidence-Backed)</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600">
                      {analysis.possibleSkillGaps.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="font-semibold text-slate-900 mb-1">Recommended Next Action</div>
                    <p className="text-slate-700">{analysis.recommendedNextAction}</p>
                  </div>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
