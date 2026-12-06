"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { apiFetch } from "@/services/api";
import { College, Opportunity } from "@/types";
import { Calculator } from "lucide-react";

export default function ScoringPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);

  const [wGap, setWGap] = useState(40);
  const [wSkill, setWSkill] = useState(30);
  const [wStrength, setWStrength] = useState(20);
  const [wFresh, setWFresh] = useState(10);

  const [latest, setLatest] = useState<Opportunity | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const totalWeight = wGap + wSkill + wStrength + wFresh;

  const loadAll = async () => {
    const [cols, opps] = await Promise.all([
      apiFetch<College[]>("/colleges"),
      apiFetch<Opportunity[]>("/opportunities"),
    ]);
    setColleges(cols);
    setOpportunities(opps);
    if (!selectedId && cols.length > 0) {
      const demo = cols.find((c) => c.isDemo) || cols[0];
      setSelectedId(demo.id);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCalculate = async () => {
    setError("");
    if (Math.abs(totalWeight - 100) > 0.01) {
      setError(`Weights must add up to 100%. Current sum: ${totalWeight}%`);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<Opportunity>(`/colleges/${selectedId}/score`, {
        method: "POST",
        body: JSON.stringify({
          placement_gap: wGap,
          skill_need: wSkill,
          student_strength: wStrength,
          data_freshness: wFresh,
        }),
      });
      setLatest(res);
      loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Opportunity Scoring Engine">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex-1 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Select College
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-slate-600">Placement Gap (%)</label>
                  <input type="number" min={0} max={100} value={wGap} onChange={(e) => setWGap(Number(e.target.value))} className="w-full mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-slate-600">Skill Need (%)</label>
                  <input type="number" min={0} max={100} value={wSkill} onChange={(e) => setWSkill(Number(e.target.value))} className="w-full mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-slate-600">Student Strength (%)</label>
                  <input type="number" min={0} max={100} value={wStrength} onChange={(e) => setWStrength(Number(e.target.value))} className="w-full mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-slate-600">Data Freshness (%)</label>
                  <input type="number" min={0} max={100} value={wFresh} onChange={(e) => setWFresh(Number(e.target.value))} className="w-full mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-2">
              <span className={`text-xs font-semibold ${totalWeight === 100 ? "text-emerald-700" : "text-rose-600"}`}>
                Total Weight: {totalWeight}% {totalWeight === 100 ? "✓" : "(Must equal 100%)"}
              </span>
              <Button onClick={handleCalculate} disabled={loading || totalWeight !== 100}>
                <Calculator className="h-4 w-4" />
                {loading ? "Calculating..." : "Calculate Opportunity Score"}
              </Button>
            </div>
          </div>

          {error && (
            <div className="mt-3 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}
        </Card>

        {latest && (
          <Card className="border-blue-200 bg-blue-50/20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {latest.college?.name} — Score:{" "}
                  <span className="text-blue-600">
                    {latest.overallScore !== null ? `${latest.overallScore} / 100` : "Insufficient Data"}
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{latest.missingDataNotes}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={latest.category === "High" ? "verified" : latest.category === "Medium" ? "warning" : "default"}>
                  {latest.category} Opportunity
                </Badge>
                <Badge variant={latest.isProvisional ? "demo" : "teal"}>
                  {latest.completenessPct}% Completeness {latest.isProvisional ? "(Provisional)" : ""}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {latest.factors.map((f) => (
                <div key={f.id} className="rounded-lg bg-white border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{f.factorName} (Weight: {f.weight}%)</span>
                    <span>{f.dataAvailable && f.rawScore !== null ? `${f.rawScore} / 100` : "Missing"}</span>
                  </div>
                  <div className="text-slate-500">Data: {f.supportingData}</div>
                  <div className="text-slate-700">{f.explanation}</div>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card className="p-0 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-900">College Opportunity Ranking</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">College</th>
                  <th className="px-4 py-3">Overall Score</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Completeness</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {opportunities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No opportunity scores calculated yet. Select a college above and click Calculate.
                    </td>
                  </tr>
                ) : (
                  opportunities.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">{o.college?.name}</td>
                      <td className="px-4 py-3 font-bold text-blue-600">
                        {o.overallScore !== null ? `${o.overallScore}` : "Insufficient Data"}
                      </td>
                      <td className="px-4 py-3">{o.category}</td>
                      <td className="px-4 py-3">{o.completenessPct}%</td>
                      <td className="px-4 py-3">
                        <Badge variant={o.isProvisional ? "demo" : "verified"}>
                          {o.isProvisional ? "Provisional" : "Complete"}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
