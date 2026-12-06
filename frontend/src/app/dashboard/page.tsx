"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card, verificationBadgeVariant } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import {
  Building2,
  CheckCircle2,
  FileText,
  Clock,
  Target,
  TrendingUp,
  Search,
  AlertCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface DashboardStats {
  summary: {
    total_colleges: number;
    verified_colleges: number;
    average_placement_rate: number | null;
    average_placed_per_college: number | null;
    high_opportunity_colleges: number;
    proposals_generated: number;
    pending_followups: number;
    pending_approvals: number;
  };
  charts: {
    location_distribution: Array<{ location: string; count: number }>;
    opportunity_comparison: Array<{ name: string; score: number | null; category: string }>;
    branch_distribution: Array<{ branch: string; count: number }>;
  };
}

interface DashboardActivity {
  recent_colleges: Array<{ id: number; name: string; city: string; verificationStatus: string; isDemo: boolean }>;
  recent_proposals: Array<{ id: number; title: string; status: string; college?: { name: string } }>;
  upcoming_followups: Array<{ id: number; title: string; dueDate: string; college?: { name: string } }>;
  pending_approvals: Array<{ id: number; channel: string; subject: string | null; college?: { name: string } }>;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activity, setActivity] = useState<DashboardActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<DashboardStats>("/dashboard/stats"),
      apiFetch<DashboardActivity>("/dashboard/activity"),
    ])
      .then(([s, a]) => {
        setStats(s);
        setActivity(a);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Dashboard — Kurnool Partnership Intelligence">
      <div className="space-y-6">
        {/* Top Action Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-[#111827] via-[#131f38] to-[#0f1c2e] border border-white/10 rounded-2xl p-6 shadow-lg shadow-black/20">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1f8cf9]/15 border border-[#1f8cf9]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#5babfb] mb-2">
              Campus Partnership Intelligence Agent
            </div>
            <h2 className="font-heading text-xl font-bold text-white">
              Campus Partnership Overview
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Real-time database metrics, placement analytics, and AI opportunity intelligence.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/assistant">
              <Button variant="teal" className="w-full sm:w-auto">
                Ask AI Assistant
              </Button>
            </Link>
            <Link href="/discovery">
              <Button variant="primary" className="w-full sm:w-auto">
                <Search className="h-4 w-4" />
                Discover Colleges
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="h-24 animate-pulse bg-slate-100">
                <div />
              </Card>
            ))}
          </div>
        ) : (
          stats && (
            <>
              {/* 6 Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Card>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 uppercase">Total Colleges</span>
                    <Building2 className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.summary.total_colleges}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 uppercase">Verified Colleges</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.summary.verified_colleges}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 uppercase">
                      {stats.summary.average_placement_rate !== null
                        ? "Avg Placement Rate"
                        : "Avg Placed / College"}
                    </span>
                    <TrendingUp className="h-4 w-4 text-teal-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.summary.average_placement_rate !== null
                      ? `${stats.summary.average_placement_rate}%`
                      : stats.summary.average_placed_per_college ?? "—"}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 uppercase">High Opportunity</span>
                    <Target className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.summary.high_opportunity_colleges}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 uppercase">Proposals Generated</span>
                    <FileText className="h-4 w-4 text-teal-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.summary.proposals_generated}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 uppercase">Pending Follow-ups</span>
                    <Clock className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">
                    {stats.summary.pending_followups}
                  </div>
                </Card>
              </div>

              {/* 3 Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <h3 className="text-sm font-semibold text-slate-900 mb-4">
                    College Distribution by Location
                  </h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.charts.location_distribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="location" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#94a3b8" }} />
                        <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "rgba(255,255,255,0.12)", color: "#f8fafc" }} />
                        <Bar dataKey="count" fill="#1f8cf9" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card>
                  <h3 className="text-sm font-semibold text-slate-900 mb-4">
                    Opportunity Score Comparison
                  </h3>
                  {stats.charts.opportunity_comparison.filter((d) => d.score !== null).length === 0 ? (
                    <div className="h-56 flex flex-col items-center justify-center text-sm text-slate-500">
                      <p>Insufficient Data or no opportunity scores calculated yet.</p>
                      <Link href="/scoring" className="text-blue-600 hover:underline mt-1 text-xs">
                        Calculate Opportunity Scores →
                      </Link>
                    </div>
                  ) : (
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stats.charts.opportunity_comparison.filter((d) => d.score !== null)}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="score" name="Opportunity Score" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="text-sm font-semibold text-slate-900 mb-4">
                    Engineering Branch Distribution
                  </h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.charts.branch_distribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="branch" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#94a3b8" }} />
                        <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "rgba(255,255,255,0.12)", color: "#f8fafc" }} />
                        <Bar dataKey="count" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Recent Activity */}
              {activity && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <h3 className="text-sm font-semibold text-slate-900 mb-3">
                      Recently Updated Colleges
                    </h3>
                    <div className="divide-y divide-slate-100">
                      {activity.recent_colleges.map((c) => (
                        <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <Link
                              href={`/colleges/${c.id}`}
                              className="text-sm font-medium text-blue-600 hover:underline"
                            >
                              {c.name}
                            </Link>
                            <div className="text-xs text-slate-500">{c.city}</div>
                          </div>
                          <Badge variant={verificationBadgeVariant(c.verificationStatus, c.isDemo)}>
                            {c.verificationStatus}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card>
                    <h3 className="text-sm font-semibold text-slate-900 mb-3">
                      Pending Approvals & Upcoming Follow-ups
                    </h3>
                    <div className="space-y-3 text-sm">
                      {activity.pending_approvals.length === 0 &&
                      activity.upcoming_followups.length === 0 ? (
                        <p className="text-slate-500 text-xs">
                          No pending approvals or follow-ups at the moment.
                        </p>
                      ) : (
                        <>
                          {activity.pending_approvals.map((m) => (
                            <div
                              key={`app-${m.id}`}
                              className="flex items-center justify-between rounded-lg bg-amber-50 border border-amber-200 px-3 py-2"
                            >
                              <div>
                                <div className="font-medium text-slate-900 text-xs">
                                  Approval needed: {m.channel.toUpperCase()} — {m.college?.name}
                                </div>
                              </div>
                              <Link href="/outreach" className="text-xs font-medium text-blue-600 hover:underline">
                                Review
                              </Link>
                            </div>
                          ))}
                          {activity.upcoming_followups.map((f) => (
                            <div
                              key={`fu-${f.id}`}
                              className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2"
                            >
                              <div>
                                <div className="font-medium text-slate-900 text-xs">{f.title}</div>
                                <div className="text-[11px] text-slate-500">
                                  {f.college?.name} · Due {new Date(f.dueDate).toLocaleDateString()}
                                </div>
                              </div>
                              <Link href="/crm" className="text-xs font-medium text-blue-600 hover:underline">
                                Open CRM
                              </Link>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </Card>
                </div>
              )}
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
